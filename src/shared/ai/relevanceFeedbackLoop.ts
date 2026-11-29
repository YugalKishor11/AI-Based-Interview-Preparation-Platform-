// src/shared/ai/relevanceFeedbackLoop.ts
// Candidate Relevance Feedback Loop & Consistency Guard (Prompt 6E: E6)

import { InterviewBrief, InterviewThread } from './interviewBrief';
import { CoverageState, getNextThreadHint } from './coverageTracker';
import { buildGroundedSafeReply, lintInterviewerReply } from './styleGuard';

export interface RelevanceIntentResult {
  intent:
    | 'answer'
    | 'complaint_off_domain'
    | 'request_project_focus'
    | 'topic_change_request'
    | 'clarification_request'
    | 'repeat_request'
    | 'meta_question'
    | 'unclaimed_work'
    | 'difficulty_adjustment';
  isComplaint: boolean;
  topicHint?: string;
}

/**
 * Detects complaints, pushbacks, and redirection requests from candidate speech.
 */
export function detectRelevanceIntent(candidateText: string): RelevanceIntentResult {
  const lower = candidateText.toLowerCase().trim();

  // 1. Off-domain complaints
  if (
    /not (related to|in|part of) my (domain|field|background|area|experience)|outside my domain|wrong domain|i('m| am) an? (ai|ml|machine learning|data|nlp|cv) /i.test(
      lower
    )
  ) {
    return { intent: 'complaint_off_domain', isComplaint: true };
  }

  // 2. Request to discuss own project
  if (
    /ask (me )?about my project|talk about my project|look at my (project|resume)|discuss my project|can we do my project/i.test(
      lower
    )
  ) {
    return { intent: 'request_project_focus', isComplaint: false };
  }

  // 3. Unclaimed work pushback
  if (/i didn'?t (do|build|work on|touch|write) this|that wasn'?t my part|i was not involved in/i.test(lower)) {
    return { intent: 'unclaimed_work', isComplaint: true };
  }

  // 4. Topic change request
  if (
    /can we (switch|move|pivot|change|skip)|next (question|topic|problem)|another question|different topic/i.test(
      lower
    )
  ) {
    return { intent: 'topic_change_request', isComplaint: false };
  }

  // 5. Repeat request
  if (/repeat (that|the question)|say that again|didn'?t hear|pardon|what was that/i.test(lower)) {
    return { intent: 'repeat_request', isComplaint: false };
  }

  // 6. Meta questions (are you human, etc.)
  if (/are you (a )?human|are you an? ai|is this real|who are you/i.test(lower)) {
    return { intent: 'meta_question', isComplaint: false };
  }

  // 7. Difficulty adjustment
  if (/too (hard|complex|difficult|easy|simple)|simpler question|easier question/i.test(lower)) {
    return { intent: 'difficulty_adjustment', isComplaint: false };
  }

  return { intent: 'answer', isComplaint: false };
}

/**
 * Consistency Guard:
 * Prevents the AI from promising a change while asking about the same or banned topic.
 */
export function checkConsistencyGuard(params: {
  replyText: string;
  intent: string;
  candidateText: string;
  activeThread: InterviewThread;
  complaintBlocklist: string[];
}): { isConsistent: boolean; reason?: string } {
  const replyLower = params.replyText.toLowerCase();

  // If the reply promised a pivot / change
  const promisedPivot = /pivot|switch|move away|fair enough|sorry about that|different (topic|direction)/i.test(replyLower);

  // Check if reply still contains any banned or blocklisted terms
  for (const banned of params.complaintBlocklist) {
    if (banned.length > 3 && replyLower.includes(banned.toLowerCase())) {
      return {
        isConsistent: false,
        reason: `Reply mentioned blocklisted/complained topic: "${banned}"`,
      };
    }
  }

  // If candidate complained about off-domain, verify reply actually apologizes and does NOT argue
  if (params.intent === 'complaint_off_domain') {
    const hasApology = /sorry|fair enough|apologies|understandable|my bad/i.test(replyLower);
    const hasDefense = /core fundamentals|need to evaluate|part of the standard|you should know/i.test(replyLower);

    if (!hasApology || hasDefense) {
      return {
        isConsistent: false,
        reason: 'Reply failed to apologize or defended off-domain topic',
      };
    }
  }

  // If candidate asked about their project, verify reply references a project
  if (params.intent === 'request_project_focus') {
    const mentionsProject = /project|built|work on|caught my eye/i.test(replyLower);
    if (!mentionsProject) {
      return {
        isConsistent: false,
        reason: 'Reply promised project focus but asked generic question',
      };
    }
  }

  return { isConsistent: true };
}

/**
 * Runs the relevance feedback loop and returns a guaranteed safe, compliant conversational turn.
 */
export function resolveRelevanceTurn(params: {
  rawReply: string;
  candidateText: string;
  brief: InterviewBrief;
  coverage: CoverageState;
}): {
  finalReply: string;
  intent: string;
  wasGuardTriggered: boolean;
  selectedThread: InterviewThread;
} {
  const { intent, isComplaint } = detectRelevanceIntent(params.candidateText);
  const activeThread =
    params.coverage.threads.find((t) => t.id === params.coverage.activeThreadId) || params.brief.threads[0];

  // 1. Lint the raw reply
  const lintResult = lintInterviewerReply({ text: params.rawReply });

  // 2. Check Consistency Guard
  const consistency = checkConsistencyGuard({
    replyText: lintResult.cleanedText,
    intent,
    candidateText: params.candidateText,
    activeThread,
    complaintBlocklist: params.coverage.complaintBlocklist,
  });

  // If both style lint and consistency guard pass, use cleaned reply
  if (lintResult.isValid && consistency.isConsistent) {
    return {
      finalReply: lintResult.cleanedText,
      intent,
      wasGuardTriggered: false,
      selectedThread: activeThread,
    };
  }

  // 3. Guaranteed Safe Fallback Generation
  const fallbackProjectThread =
    params.brief.threads.find((t) => t.kind === 'project' && t.status !== 'complained') ||
    params.brief.threads.find((t) => t.kind === 'project') ||
    activeThread;

  let safeReply = '';
  if (intent === 'complaint_off_domain') {
    safeReply = `Fair enough, that one wasn't a good fit for your background, sorry about that. Let's talk about your actual work. In ${fallbackProjectThread.title}, what was the core technical problem you were solving?`;
  } else if (intent === 'request_project_focus') {
    safeReply = `Sure thing! Your work on ${fallbackProjectThread.title} caught my eye. Could you walk me through how you architected it and what your part was?`;
  } else if (intent === 'topic_change_request') {
    const nextHint = getNextThreadHint(params.coverage, params.brief) || fallbackProjectThread;
    safeReply = buildGroundedSafeReply(nextHint.title, 'walk_through');
  } else {
    safeReply = buildGroundedSafeReply(fallbackProjectThread.title, 'story_prompt');
  }

  return {
    finalReply: safeReply,
    intent,
    wasGuardTriggered: true,
    selectedThread: fallbackProjectThread,
  };
}
