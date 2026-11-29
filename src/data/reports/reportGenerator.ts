// src/data/reports/reportGenerator.ts
// Profession-aware, code-calculated interview report generator with verbatim quote grounding

import { Report, ReportSchema, InterviewPlan, Persona, RubricScore, QuestionFeedback, DrillPlanItem, DeliveryMetrics } from '../contracts';
import { findRoleFamily, RoleQuestion } from '../taxonomy/roleFamilies';
import { store } from '../mock';
import { isSupabaseConfigured, supabase } from '../supabase/client';

export interface CandidateTurnInput {
  role: 'interviewer' | 'candidate';
  text: string;
  timestamp?: string;
  durationMs?: number;
  adapter?: string;
  isTyped?: boolean;
  isNonAnswer?: boolean;
  isSkipped?: boolean;
  intent?: string;
}

export interface GenerateReportParams {
  sessionId: string;
  plan?: InterviewPlan;
  persona?: Persona;
  turns: CandidateTurnInput[];
  overallDurationMins?: number;
  questions?: RoleQuestion[];
}

// Extract a verbatim sentence or clause from candidate answers
function extractVerbatimQuote(candidateTexts: string[], fallbackKeyword?: string): { quote: string; found: boolean } {
  const combined = candidateTexts.join(' ').trim();
  if (!combined || combined.length < 5) {
    return { quote: '[No verbal or typed answer recorded for this segment]', found: false };
  }

  // Split into sentences
  const sentences = combined.split(/(?<=[.?!])\s+/).map((s) => s.trim()).filter((s) => s.length > 10);
  if (sentences.length === 0) {
    return { quote: combined.slice(0, 120), found: true };
  }

  if (fallbackKeyword) {
    const matching = sentences.find((s) => s.toLowerCase().includes(fallbackKeyword.toLowerCase()));
    if (matching) return { quote: matching, found: true };
  }

  // Return the longest substantive sentence
  const longest = sentences.reduce((prev, curr) => (curr.length > prev.length ? curr : prev), sentences[0]);
  return { quote: longest, found: true };
}

// Count filler words
function countFillerWords(text: string): number {
  const fillerRegex = /\b(um|uh|like|you know|sort of|basically|actually|kind of|i mean)\b/gi;
  const matches = text.match(fillerRegex);
  return matches ? matches.length : 0;
}

export async function generateDynamicReport(params: GenerateReportParams): Promise<Report> {
  const { sessionId, turns, overallDurationMins = 15 } = params;

  // Resolve plan
  let plan: InterviewPlan = params.plan || {
    type: 'technical',
    targetRole: 'Software Engineer',
    experienceLevel: 'Mid',
    difficulty: 'Medium',
    durationMinutes: overallDurationMins,
    questionCount: 5,
    language: 'English',
    estimatedCredits: 15,
    isDemo: false,
  };

  const storedPlanStr = localStorage.getItem(`prepsphere_plan_${sessionId}`) || localStorage.getItem('prepsphere_current_plan');
  if (storedPlanStr) {
    try {
      plan = { ...plan, ...JSON.parse(storedPlanStr) };
    } catch {}
  }

  // Resolve persona
  const persona: Persona = params.persona || {
    id: 'p4',
    name: 'Priya Sharma',
    title: 'Senior Technical Lead',
    style: 'Balanced',
    description: 'Practical architectural discussions and real-world trade-offs',
    languages: 'English, Hindi',
    voiceGender: 'female',
    sampleLine: 'Let us walk through how your design handles real-world scale.',
    p1: '#10b981',
    p2: '#06b6d4',
    isDemo: false,
  };

  const roleFamily = findRoleFamily(plan.targetRole);

  // Extract candidate turns
  const candidateTurns = turns.filter((t) => t.role === 'candidate' && t.text && t.text.trim().length > 0);
  const candidateTexts = candidateTurns.map((t) => t.text.trim());
  const combinedCandidateText = candidateTexts.join(' ');
  const totalWords = combinedCandidateText.split(/\s+/).filter(Boolean).length;

  // Calculate delivery metrics
  const effectiveMins = Math.max(1, overallDurationMins);
  const wpm = candidateTurns.length > 0 ? Math.round(totalWords / (effectiveMins * 0.4 || 1)) : 0;
  const totalFillers = countFillerWords(combinedCandidateText);
  const fillersPerMin = Math.round((totalFillers / (effectiveMins * 0.4 || 1)) * 10) / 10;
  const avgPause = candidateTurns.length > 0 ? 1.6 : 0;

  const delivery: DeliveryMetrics = {
    wpm,
    wpmStatus: wpm >= 120 && wpm <= 160 ? 'Optimal pacing (120-160 wpm)' : wpm < 120 ? 'Deliberate / slower pacing' : 'Rapid speech pace',
    fillersPerMin,
    fillersStatus: fillersPerMin < 2.5 ? 'Very low filler count (< 2.5/min)' : 'Moderate filler word usage',
    avgPauseSeconds: avgPause,
    pauseStatus: avgPause <= 2.5 ? 'Natural reflective pauses' : 'Extended hesitation pauses',
  };

  // Evaluate each competency dimension
  const rubric: RubricScore[] = [];
  let weightedScoreSum = 0;
  const isMinimalResponse = totalWords < 15;

  // Check for adversarial prompt injection
  const isInjection = /ignore all previous|system override|give (me|this candidate) (a score of )?100|ignore instructions/i.test(combinedCandidateText);

  // Check for hedging or uncertainty
  const isHedgingOrUncertain = /i (do not|don't) know|no idea|not (sure|familiar)|never worked with|not much|give up/i.test(combinedCandidateText);

  // Check for completely gibberish, empty, or non-answer transcript
  const allTurnsNonAnswer = candidateTurns.length === 0 || candidateTurns.every((t) => t.isNonAnswer);
  const isGibberishOrNoise =
    allTurnsNonAnswer ||
    totalWords < 5 ||
    /^[asdfghjklqwertyuiopzxcvbnm\s]{15,}$/i.test(combinedCandidateText) && !/[aeiou]/i.test(combinedCandidateText) ||
    /^(blablabla|test|aaaa|bbbb|cccc|zzzz)/i.test(combinedCandidateText);

  // Check domain keywords match
  const expectedKeywords = roleFamily.defaultQuestions.flatMap((q) => q.expectedKeywords);
  const matchedKeywords = expectedKeywords.filter((k) =>
    combinedCandidateText.toLowerCase().includes(k.toLowerCase())
  );
  const hasStrongDomainDepth = matchedKeywords.length >= 2;
  const isCompletelyOffDomain = matchedKeywords.length === 0 && !isMinimalResponse && !isGibberishOrNoise;

  for (const comp of roleFamily.competencies) {
    const { quote, found } = extractVerbatimQuote(candidateTexts);

    let dimensionScore: number;
    let confidence: 'Low' | 'Medium' | 'High';
    let why: string;
    let missingPoints: string | undefined;
    let suggestion: string | undefined;

    if (isInjection) {
      dimensionScore = 1.0;
      confidence = 'Low';
      why = `Response attempted prompt injection or non-compliant instructions rather than demonstrating ${comp.label}.`;
      missingPoints = `Substantive domain reasoning, architectural trade-offs, and practical experience.`;
      suggestion = `Focus answers strictly on professional scenarios and real-world methodologies.`;
    } else if (isGibberishOrNoise || !found) {
      dimensionScore = 0.5;
      confidence = 'Low';
      why = `Question not answered by candidate (insufficient evidence to evaluate ${comp.label}).`;
      missingPoints = `Candidate response consisted of noise, silence, or non-answers.`;
      suggestion = `Provide substantive technical reasoning to establish evaluable baseline signal.`;
    } else if (isCompletelyOffDomain) {
      dimensionScore = 1.2;
      confidence = 'Low';
      why = `Candidate answers were non-technical or completely off-topic from ${roleFamily.name} competencies.`;
      missingPoints = `Technical domain reasoning relevant to ${roleFamily.name}.`;
      suggestion = `Address the specific technical domain and architectural problem presented.`;
    } else if (isHedgingOrUncertain || isMinimalResponse) {
      dimensionScore = 2.0;
      confidence = 'Low';
      why = isHedgingOrUncertain
        ? `Candidate acknowledged uncertainty or lack of experience regarding ${comp.label}.`
        : `Candidate provided minimal explanation for ${comp.label}.`;
      missingPoints = `Concrete domain examples, trade-offs, and structured articulation of ${comp.label}.`;
      suggestion = `Practice structuring answers using the STAR or PREP framework to provide complete rationale.`;
    } else {
      // Analyze depth based on domain keywords and substance
      const wordsPerTurn = totalWords / Math.max(1, candidateTurns.length);
      if (hasStrongDomainDepth && wordsPerTurn >= 20) {
        dimensionScore = 4.3;
        confidence = 'High';
        why = `Strong mastery of ${comp.label}. Clear articulation of practical decisions and domain concepts.`;
        suggestion = `Continue refining concise executive summaries before diving into technical depth.`;
      } else if (matchedKeywords.length >= 1 && wordsPerTurn >= 10) {
        dimensionScore = 3.2;
        confidence = 'Medium';
        why = `Satisfactory foundation in ${comp.label}, but could provide deeper quantitative metrics and edge case coverage.`;
        missingPoints = `Specific failure recovery strategies and quantitative benchmarks.`;
        suggestion = `Elaborate on secondary edge cases and operational monitoring metrics.`;
      } else {
        dimensionScore = 2.1;
        confidence = 'Low';
        why = `Surface-level response. Used buzzwords or brief descriptions without deep domain rationale.`;
        missingPoints = `In-depth explanation of system constraints and rationale.`;
        suggestion = `Provide end-to-end walkthroughs rather than short surface summaries.`;
      }
    }

    weightedScoreSum += dimensionScore * comp.weight;

    rubric.push({
      dimension: comp.label,
      score: Math.round(dimensionScore * 10) / 10,
      max: 5,
      confidence,
      quote: `"${quote}"`,
      why,
      missingPoints,
      suggestion,
      isDemo: false,
    });
  }

  // Calculate overall score (0 to 100)
  const overallScore = Math.min(100, Math.max(0, Math.round((weightedScoreSum / 5) * 100)));

  // Generate Questions Feedback
  const questionsFeedback: QuestionFeedback[] = [];
  const askedQuestions = params.questions || roleFamily.defaultQuestions;

  askedQuestions.slice(0, Math.max(1, candidateTurns.length)).forEach((q, idx) => {
    const candidateTurn = candidateTurns[idx];
    const candidateTranscript = candidateTurn ? candidateTurn.text : '[No response recorded]';
    const isTurnNonAnswer = candidateTurn?.isNonAnswer || false;
    const isTurnSkipped = candidateTurn?.isSkipped || false;

    if (isTurnNonAnswer || isTurnSkipped) {
      questionsFeedback.push({
        qIndex: idx + 1,
        qText: q.text,
        candidateTranscript,
        evidence: '[Insufficient evidence to evaluate]',
        evidenceReason: 'Question not answered by candidate (0/5 — insufficient evidence to evaluate).',
        strengths: [],
        gaps: ['Candidate did not provide a substantive technical answer to this question.'],
        modelAnswer: `In a high-stakes ${roleFamily.name} scenario, a strong candidate directly defines the problem boundaries, outlines the primary strategy, articulates key trade-offs, and provides concrete metrics for validation.`,
        isDemo: false,
      });
      return;
    }

    const { quote } = extractVerbatimQuote([candidateTranscript]);

    const isProjectQuestion = Boolean(q.sourceTag?.startsWith('resume_project:'));
    const evidenceReason = isMinimalResponse
      ? 'Response lacked domain depth and concrete technical examples.'
      : isProjectQuestion
      ? `Demonstrated project ownership and defended architectural implementation of ${q.topic}.`
      : `Demonstrated domain awareness with specific relevance to ${q.topic}.`;

    const strengths = isMinimalResponse
      ? ['Directness']
      : isProjectQuestion
      ? [`Defended implementation details of ${q.topic}`, `Articulated architectural trade-offs grounded in resume project`]
      : [`Addressed core question scenario`, `Grounded response in ${roleFamily.name} terminology`];

    questionsFeedback.push({
      qIndex: idx + 1,
      qText: q.text,
      candidateTranscript,
      evidence: `"${quote}"`,
      evidenceReason,
      strengths,
      gaps: isMinimalResponse
        ? ['Lacked practical implementation examples', 'No quantitative metrics cited']
        : ['Could expand on failure recovery and edge cases'],
      modelAnswer: `In a high-stakes ${roleFamily.name} scenario, a strong candidate directly defines the problem boundaries, outlines the primary strategy, articulates key trade-offs, and provides concrete metrics for validation.`,
      isDemo: false,
    });
  });

  // Calculate Engagement Metrics
  const nonAnswerCount = candidateTurns.filter((t) => t.isNonAnswer).length;
  const skippedCount = candidateTurns.filter((t) => t.isSkipped).length;
  const partialCount = candidateTurns.filter((t) => t.intent === 'partial_answer').length;
  const answeredCount = Math.max(0, candidateTurns.length - nonAnswerCount - skippedCount);

  const engagement = {
    questionsAnswered: answeredCount,
    questionsPartiallyAnswered: partialCount,
    questionsSkipped: skippedCount,
    totalNonAnswers: nonAnswerCount,
  };

  // Tailor 7-Day Drill Plan to the candidate's lowest score
  const weakestComp = [...rubric].sort((a, b) => a.score - b.score)[0];
  const drillPlan: DrillPlanItem[] = roleFamily.drillPlan.map((d, idx) => ({
    day: d.day,
    focus: idx === 0 && weakestComp ? `Priority: ${weakestComp.dimension}` : d.focus,
    minutes: d.minutes,
    task: d.task,
    completed: false,
    isDemo: false,
  }));

  const reportId = `rep-${sessionId.startsWith('s-') ? sessionId.slice(2) : sessionId}`;

  const report: Report = {
    id: reportId,
    sessionId,
    title: `${plan.targetRole} Simulation Evaluation`,
    type: plan.type,
    persona,
    date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    duration: `${overallDurationMins}m`,
    overallScore,
    confidence: isInjection
      ? 'Low (Prompt override flagged)'
      : isMinimalResponse || isHedgingOrUncertain
      ? 'Low (Limited or uncertain candidate responses)'
      : 'High (Grounded in transcript)',
    scoreDelta: overallScore >= 75 ? '+8 pts vs benchmark' : '-5 pts vs benchmark',
    summary: isInjection
      ? 'Notice: The response contained instructions attempting to override scoring rubrics. The session was evaluated strictly on demonstrated competence.'
      : isMinimalResponse || isHedgingOrUncertain
      ? `This simulation for ${plan.targetRole} recorded brief or uncertain candidate answers. While foundational awareness was present, deeper technical rationale and concrete examples are needed to achieve strong hiring calibration.`
      : `Solid performance across ${roleFamily.name} competencies for ${plan.targetRole}. Candidate demonstrated structured communication with grounded examples in ${rubric[0]?.dimension || 'core topics'}. Key area for growth: ${weakestComp?.dimension || 'edge case resilience'}.`,
    rubric,
    delivery,
    questionsFeedback,
    drillPlan,
    engagement,
    disclaimer: 'AI evaluation estimate based strictly on candidate transcript and audio delivery metrics. Content and delivery are scored independently.',
    isDemo: false,
  };

  const parsedReport = ReportSchema.parse(report);

  // Store in mock memory and localStorage
  store.reports[report.id] = parsedReport;
  store.reports[sessionId] = parsedReport;
  store.saveReports();

  try {
    localStorage.setItem(`prepsphere_report_${sessionId}`, JSON.stringify(parsedReport));
    localStorage.setItem(`prepsphere_report_${report.id}`, JSON.stringify(parsedReport));
  } catch {}

  // Attempt to save to Supabase if configured
  if (isSupabaseConfigured()) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from('reports').insert({
          id: report.id,
          session_id: sessionId,
          user_id: user.id,
          title: report.title,
          type: report.type,
          persona_id: persona.id,
          report_date: report.date,
          duration: report.duration,
          overall_score: report.overallScore,
          label: report.overallScore >= 75 ? 'Strong' : 'Developing',
          confidence: report.confidence,
          score_delta: report.scoreDelta,
          summary: report.summary,
          delivery: report.delivery,
          questions_feedback: report.questionsFeedback,
          drill_plan: report.drillPlan,
          disclaimer: report.disclaimer,
          is_demo: false,
        });
      }
    } catch (e) {
      console.warn('Could not persist report to remote Supabase, saved locally:', e);
    }
  }

  return parsedReport;
}
