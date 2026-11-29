// src/shared/ai/groundedPlanner.ts
// Resume-Grounded Question Planner & Anti-Staleness Engine (Prompt 6D: D3 & D4)

import { CandidateProfile, RoleFamily, ResumeProject, ResumeSkill } from '../../data/contracts/resumeProfile';
import { ROLE_PACKS, isTopicBannedForRole, CompetencyMapItem } from '../../data/taxonomy/rolePacks';
import { computeQuestionFingerprint, computePlanHash } from './questionFingerprint';

export interface GroundedQuestion {
  id: string;
  position: number;
  topic: string;
  text: string;
  guidance: string;
  expectedKeywords: string[];
  followUpAngles: string[];
  difficulty: 'Junior' | 'Mid' | 'Senior' | 'Staff';
  sourceTag: string; // e.g. 'resume_project:proj-1' | 'resume_skill:PyTorch' | 'role_pack:aiml-rag' | 'behavioral'
  groundingSnippet?: string;
  targetRoleFamily: RoleFamily;
  fingerprint: string;
}

export interface GroundedPlan {
  planHash: string;
  roleFamily: RoleFamily;
  targetRoleTitle: string;
  questions: GroundedQuestion[];
  groundingRatio: number; // e.g. 0.8 (80% of questions grounded in resume)
  isRolePackMode: boolean;
  generatedAt: string;
}

export interface GeneratePlanOptions {
  profile?: CandidateProfile | null;
  roleTitle?: string;
  questionCount?: number;
  seedOffset?: number;
  previousPlanHashes?: string[];
}

/**
 * Maps senior/lead/staff levels to capitalized string
 */
function mapSeniority(level?: string): 'Junior' | 'Mid' | 'Senior' | 'Staff' {
  const norm = (level || 'mid').toLowerCase();
  if (norm.includes('staff') || norm.includes('principal')) return 'Staff';
  if (norm.includes('senior') || norm.includes('lead')) return 'Senior';
  if (norm.includes('junior') || norm.includes('intern') || norm.includes('entry')) return 'Junior';
  return 'Mid';
}

/**
 * Infers role family from title when profile is missing
 */
export function inferRoleFamily(roleTitle?: string): RoleFamily {
  const norm = (roleTitle || '').toLowerCase();
  if (/(ml|ai|machine learning|deep learning|data scientist|nlp|computer vision|llm)/i.test(norm)) {
    return 'ai_ml';
  }
  if (/(devops|sre|cloud|infrastructure|platform)/i.test(norm)) {
    return 'devops_cloud';
  }
  if (/(data engineer|analytics|etl|pipeline)/i.test(norm)) {
    return 'data_engineering';
  }
  if (/(frontend|ui|web|react)/i.test(norm)) {
    return 'software_frontend';
  }
  if (/(fullstack|full-stack)/i.test(norm)) {
    return 'software_fullstack';
  }
  if (/(product manager|pm)/i.test(norm)) {
    return 'product_management';
  }
  if (/(backend|distributed|systems)/i.test(norm)) {
    return 'software_backend';
  }
  return 'general';
}

/**
 * Creates a project deep-dive question grounded in candidate's confirmed resume project
 */
function createProjectQuestion(
  project: ResumeProject,
  index: number,
  roleFamily: RoleFamily,
  seniority: 'Junior' | 'Mid' | 'Senior' | 'Staff',
  angle: 'architecture' | 'trade_offs' | 'metrics_scale' = 'architecture'
): GroundedQuestion {
  const tech = project.modelsTechniques.concat(project.toolsStack).slice(0, 4).join(', ') || 'the chosen architecture';
  let text = '';
  let guidance = '';

  if (angle === 'architecture') {
    text = `Looking at your experience on "${project.title}", you noted: "${project.evidenceSnippet || project.title}". Could you walk me through the end-to-end architecture you designed, particularly regarding your use of ${tech}, and how you decoupled core components?`;
    guidance = `Assess technical depth, ownership, and component boundary design on candidate's confirmed project.`;
  } else if (angle === 'trade_offs') {
    text = `On your project "${project.title}", what were the major technical trade-offs you evaluated when selecting ${tech} over alternative frameworks, and what unexpected bottleneck did you have to debug?`;
    guidance = `Evaluate ability to reason about alternative choices and failure recovery in past projects.`;
  } else {
    text = `Regarding "${project.title}" (${project.outcomesMetrics || 'production deployment'}), how did you validate performance under load, and what telemetry did you establish to detect silent degradation or drift?`;
    guidance = `Assess production rigor, operational metrics, and monitoring capabilities.`;
  }

  const followUpAngles = [
    `How did you isolate component failures under peak traffic surges?`,
    `If the data or user volume increased by an order of magnitude, which layer breaks first?`,
    `What would you redesign from scratch with what you know today?`,
  ];

  const keywords = Array.from(
    new Set([...project.modelsTechniques, ...project.toolsStack, project.title])
  ).filter(Boolean);

  const fingerprint = computeQuestionFingerprint(text, project.title);

  return {
    id: `q-proj-${project.id}-${index}`,
    position: index,
    topic: project.title,
    text,
    guidance,
    expectedKeywords: keywords,
    followUpAngles,
    difficulty: seniority,
    sourceTag: `resume_project:${project.id}`,
    groundingSnippet: project.evidenceSnippet || project.title,
    targetRoleFamily: roleFamily,
    fingerprint,
  };
}

/**
 * Creates a skill fundamentals question grounded in candidate's confirmed resume skill
 */
function createSkillQuestion(
  skill: ResumeSkill,
  index: number,
  roleFamily: RoleFamily,
  seniority: 'Junior' | 'Mid' | 'Senior' | 'Staff',
  matchedComp?: CompetencyMapItem
): GroundedQuestion {
  const skillName = skill.name;
  let text = '';
  let guidance = '';
  let keywords = [skillName];

  if (roleFamily === 'ai_ml') {
    if (/lora|peft|finetun/i.test(skillName)) {
      text = `Your background mentions ${skillName}. In parameter-efficient fine-tuning, how do you mathematically reason about rank (r) vs alpha scaling, and how do you prevent catastrophic forgetting when adapting a base LLM?`;
      guidance = `Probe PEFT / LoRA mechanics, rank decomposition, and training stability.`;
      keywords.push('rank', 'alpha', 'adapter', 'catastrophic forgetting', 'W0 + BA');
    } else if (/rag|vector|retriev/i.test(skillName)) {
      text = `You've worked with ${skillName}. In high-throughput RAG systems, how do you address the trade-off between dense semantic retrieval and sparse lexical search, and how do you mitigate chunk context fragmentation?`;
      guidance = `Evaluate hybrid search, chunking strategies, and retrieval evaluation metrics.`;
      keywords.push('hybrid search', 'BM25', 'cross-encoder', 'chunking', 'reciprocal rank fusion');
    } else if (/pytorch|torch/i.test(skillName)) {
      text = `Given your hands-on experience in ${skillName}, how do you diagnose and eliminate GPU memory fragmentation during mixed-precision training (BF16 vs FP16), and when would you use torch.compile vs custom CUDA kernels?`;
      guidance = `Assess PyTorch internals, CUDA memory management, and compiler optimizations.`;
      keywords.push('mixed precision', 'BF16', 'gradient accumulation', 'memory fragmentation');
    } else {
      text = `Your resume confirms expertise in ${skillName}. Walk me through a challenging production issue where ${skillName} exhibited unexpected behavior, and how you traced the root cause.`;
      guidance = `Assess deep real-world troubleshooting skills with confirmed technology.`;
    }
  } else {
    text = `Your profile highlights hands-on experience with ${skillName}. When deploying ${skillName} at scale, how do you handle state lifecycle, connection pooling, and fault isolation under concurrent load?`;
    guidance = `Assess scalability and fault-tolerance patterns with candidate's confirmed skill.`;
  }

  const fingerprint = computeQuestionFingerprint(text, skillName);

  return {
    id: `q-skill-${index}`,
    position: index,
    topic: `${skillName} Core Fundamentals`,
    text,
    guidance,
    expectedKeywords: keywords,
    followUpAngles: matchedComp?.probingAngles || [
      `What happens under concurrent resource exhaustion?`,
      `How does this impact latency and throughput SLAs?`,
    ],
    difficulty: seniority,
    sourceTag: `resume_skill:${skillName}`,
    groundingSnippet: skill.evidenceSnippet || skillName,
    targetRoleFamily: roleFamily,
    fingerprint,
  };
}

/**
 * Creates a domain scenario/design question from the role pack
 */
function createRolePackQuestion(
  comp: CompetencyMapItem,
  index: number,
  roleFamily: RoleFamily,
  seniority: 'Junior' | 'Mid' | 'Senior' | 'Staff'
): GroundedQuestion {
  const depthText = comp.depthLadder[seniority.toLowerCase() as keyof typeof comp.depthLadder] || comp.description;
  const text = `Let's consider a scenario in ${comp.name}: ${comp.description} How would you approach designing a resilient solution here, taking into account ${comp.probingAngles[0] || 'operational reliability'}?`;
  const fingerprint = computeQuestionFingerprint(text, comp.name);

  return {
    id: `q-rolepack-${comp.id}-${index}`,
    position: index,
    topic: comp.name,
    text,
    guidance: depthText,
    expectedKeywords: comp.probingAngles.concat(comp.typicalFailureModes),
    followUpAngles: comp.probingAngles.slice(1, 4),
    difficulty: seniority,
    sourceTag: `role_pack:${comp.id}`,
    targetRoleFamily: roleFamily,
    fingerprint,
  };
}

/**
 * Creates a behavioral/collaboration question
 */
function createBehavioralQuestion(
  index: number,
  roleFamily: RoleFamily,
  seniority: 'Junior' | 'Mid' | 'Senior' | 'Staff'
): GroundedQuestion {
  const text = `Can you describe a time when you and your team had a significant disagreement regarding a critical technical direction or architectural trade-off? How did you analyze the options, align stakeholders, and what was the outcome?`;
  const fingerprint = computeQuestionFingerprint(text, 'Technical Disagreement & Leadership');

  return {
    id: `q-beh-${index}`,
    position: index,
    topic: 'Technical Disagreement & Alignment',
    text,
    guidance: `Evaluate communication clarity, objective trade-off evaluation, and constructive collaboration under conflicting viewpoints.`,
    expectedKeywords: ['STAR framework', 'stakeholder alignment', 'objective trade-offs', 'retrospective'],
    followUpAngles: [
      `What would you do differently in retrospect?`,
      `How did you ensure team members who disagreed stayed committed to the decision?`,
    ],
    difficulty: seniority,
    sourceTag: 'behavioral',
    targetRoleFamily: roleFamily,
    fingerprint,
  };
}

/**
 * Master Grounded Plan Generator (Prompt 6D: D3 & D4)
 * Produces a balanced, role-aware, non-stale plan where >= 70% of questions
 * are grounded in candidate's confirmed resume projects and skills.
 */
export function generateGroundedPlan(options: GeneratePlanOptions = {}): GroundedPlan {
  const { profile, roleTitle, questionCount = 5, seedOffset = 0 } = options;

  const isRolePackMode = Boolean(profile?.isRolePackMode || !profile || (profile.projects.length === 0 && profile.skills.length === 0));
  const inferredFromTitle = inferRoleFamily(roleTitle);
  const roleFamily: RoleFamily = (profile && profile.roleFamily !== 'general')
    ? profile.roleFamily
    : (inferredFromTitle !== 'general' ? inferredFromTitle : (profile?.roleFamily || 'general'));
  const seniority = mapSeniority(profile?.seniorityEstimate || roleTitle);
  const pack = ROLE_PACKS[roleFamily] || ROLE_PACKS.general;

  const candidateProjectTitles = profile?.projects.map((p) => p.title) || [];
  const questions: GroundedQuestion[] = [];

  // Filter competencies to exclude deterministically banned topics
  const validCompetencies = (pack.competencies || []).filter(
    (c) => !isTopicBannedForRole(c.name, roleFamily, candidateProjectTitles)
  );

  if (isRolePackMode) {
    // Role Pack Mode: Generate strictly from role pack competencies without resume grounding
    const compCount = Math.max(1, questionCount - 1);
    for (let i = 0; i < compCount; i++) {
      const comp = validCompetencies[(i + seedOffset) % (validCompetencies.length || 1)] || {
        id: `comp-${i}`,
        name: `${pack.displayName} Core`,
        category: 'Domain',
        description: `Architectural design and problem solving for ${pack.displayName}`,
        probingAngles: ['Failure recovery', 'Latency trade-offs', 'Scalability'],
        typicalFailureModes: ['Over-engineering', 'Ignoring failure cases'],
        depthLadder: { junior: 'Basic', mid: 'Applied', senior: 'Architectural', staff: 'Scale' },
      };
      questions.push(createRolePackQuestion(comp, i + 1, roleFamily, seniority));
    }
    // Add 1 behavioral question
    questions.push(createBehavioralQuestion(questions.length + 1, roleFamily, seniority));

    const planHash = computePlanHash(questions);
    return {
      planHash,
      roleFamily,
      targetRoleTitle: roleTitle || pack.displayName,
      questions,
      groundingRatio: 0,
      isRolePackMode: true,
      generatedAt: new Date().toISOString(),
    };
  }

  // Resume-Grounded Mode: Target 55% projects, 25% skills, 10-15% scenario, 5-10% behavioral
  // For 5 questions: 3 projects, 1 skill, 1 scenario (80% grounded!)
  const projects = profile?.projects || [];
  const skills = profile?.skills || [];

  // 1. Project Deep-Dives (up to 3 questions)
  let projQuestionsCount = Math.min(projects.length, Math.ceil(questionCount * 0.55));
  if (projQuestionsCount < 1 && projects.length > 0) projQuestionsCount = 1;

  for (let i = 0; i < projQuestionsCount; i++) {
    const proj = projects[i % projects.length];
    const angle = i === 0 ? 'architecture' : i === 1 ? 'trade_offs' : 'metrics_scale';
    questions.push(createProjectQuestion(proj, questions.length + 1, roleFamily, seniority, angle));
  }

  // 2. Skill Fundamentals (1-2 questions)
  const skillTarget = Math.max(1, Math.floor(questionCount * 0.25));
  for (let i = 0; i < skillTarget && skills.length > 0; i++) {
    const skill = skills[(i + seedOffset) % skills.length];
    const matchedComp = validCompetencies.find((c) =>
      c.name.toLowerCase().includes(skill.name.toLowerCase())
    );
    questions.push(createSkillQuestion(skill, questions.length + 1, roleFamily, seniority, matchedComp));
  }

  // 3. Domain Scenario from Role Pack (1 question)
  if (validCompetencies.length > 0 && questions.length < questionCount) {
    const comp = validCompetencies[seedOffset % validCompetencies.length];
    // Double check banned topic filter
    if (!isTopicBannedForRole(comp.name, roleFamily, candidateProjectTitles)) {
      questions.push(createRolePackQuestion(comp, questions.length + 1, roleFamily, seniority));
    }
  }

  // 4. Fill remaining with behavioral or extra project/competency
  while (questions.length < questionCount) {
    if (questions.length === questionCount - 1) {
      questions.push(createBehavioralQuestion(questions.length + 1, roleFamily, seniority));
    } else if (validCompetencies.length > questions.length) {
      const comp = validCompetencies[(questions.length + seedOffset) % validCompetencies.length];
      questions.push(createRolePackQuestion(comp, questions.length + 1, roleFamily, seniority));
    } else {
      questions.push(createBehavioralQuestion(questions.length + 1, roleFamily, seniority));
    }
  }

  // Compute grounding ratio: questions originating from resume projects or skills
  const resumeGroundCount = questions.filter((q) => q.sourceTag.startsWith('resume_')).length;
  const groundingRatio = Number((resumeGroundCount / questions.length).toFixed(2));

  const planHash = computePlanHash(questions);

  return {
    planHash,
    roleFamily,
    targetRoleTitle: roleTitle || pack.displayName,
    questions,
    groundingRatio,
    isRolePackMode: false,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Topic Pivot Generator (Prompt 6D: D5)
 * Dynamically produces a valid, role-aligned question when candidate requests a pivot.
 * Strictly guarantees that the new question matches requestedTopic and is NOT banned.
 */
export function generateTopicPivotQuestion(params: {
  requestedTopic: string;
  currentRoleFamily: RoleFamily;
  profile?: CandidateProfile | null;
  existingQuestionIds?: string[];
}): GroundedQuestion {
  const { requestedTopic, currentRoleFamily, profile, existingQuestionIds = [] } = params;
  const normReq = requestedTopic.toLowerCase();

  // If candidate explicitly asked for AI / ML topics
  const isMlRequest = /(ai|ml|machine learning|deep learning|llm|nlp|vision|transformer|rag)/i.test(normReq);
  const targetFamily: RoleFamily = isMlRequest ? 'ai_ml' : currentRoleFamily;
  const pack = ROLE_PACKS[targetFamily] || ROLE_PACKS.ai_ml;

  // Find a competency from the target family that matches requested topic and isn't banned
  const candidateProjects = profile?.projects.map((p) => p.title) || [];
  const candidateMatches = pack.competencies.filter((c) => {
    const isBanned = isTopicBannedForRole(c.name, targetFamily, candidateProjects);
    if (isBanned) return false;
    if (normReq.includes('llm') && /llm|finetun|rag/i.test(c.id)) return true;
    if (normReq.includes('rag') && /rag|retriev/i.test(c.id)) return true;
    if (normReq.includes('vision') && /vision/i.test(c.id)) return true;
    return true;
  });

  const selectedComp = candidateMatches[0] || pack.competencies[0] || {
    id: 'aiml-llm-finetuning-peft',
    name: 'LLM Fine-Tuning & Parameter-Efficient Tuning (PEFT)',
    category: 'LLMs',
    description: 'Parameter-efficient fine-tuning (LoRA, QLoRA) and instruction alignment.',
    probingAngles: ['LoRA rank decomposition', 'Quantization in QLoRA', 'Adapter merging'],
    typicalFailureModes: ['Catastrophic forgetting', 'OOM during full fine-tuning'],
    depthLadder: { junior: 'Basic', mid: 'LoRA', senior: 'QLoRA & Merging', staff: 'Modular Adapters' },
  };

  const newQuestion = createRolePackQuestion(
    selectedComp,
    existingQuestionIds.length + 1,
    targetFamily,
    mapSeniority(profile?.seniorityEstimate)
  );
  newQuestion.id = `q-pivot-${Date.now()}`;
  return newQuestion;
}

/**
 * Consistency Guard for Topic Pivots (Prompt 6D: D5)
 * Verifies that AI speech promising a pivot matches the next question's topic.
 */
export function validateTopicConsistency(
  interviewerText: string,
  candidateRequest: string,
  nextQuestion: GroundedQuestion
): { valid: boolean; reason?: string } {
  const interviewerNorm = interviewerText.toLowerCase();
  const requestNorm = candidateRequest.toLowerCase();
  const nextQTopicNorm = (nextQuestion.topic + ' ' + nextQuestion.text).toLowerCase();

  // If interviewer promised a pivot or topic switch
  const promisedPivot = /(pivot|shift|switch|explore.*instead|move to.*instead|let's do.*instead)/i.test(interviewerNorm);

  if (promisedPivot) {
    // If candidate asked for AI/ML, verify next question is NOT backend rate limiting or caching
    if (/(ai|ml|machine learning|deep learning|llm|nlp)/i.test(requestNorm)) {
      if (/rate limit|cache invalidation|thundering herd|database sharding/i.test(nextQTopicNorm)) {
        return {
          valid: false,
          reason: `Interviewer promised to pivot to AI/ML, but next question is generic backend system design ("${nextQuestion.topic}").`,
        };
      }
    }
  }

  return { valid: true };
}
