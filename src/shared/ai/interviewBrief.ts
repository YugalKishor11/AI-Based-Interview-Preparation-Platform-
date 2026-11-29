// src/shared/ai/interviewBrief.ts
// Conversation-First Interview Brief Architecture (Prompt 6E: E1)
// The brief provides topics, goals, and depth ladders — NEVER a fixed question list.

import { CandidateProfile, ResumeProject, ResumeSkill, RoleFamily } from '../../data/contracts/resumeProfile';
import { getRolePack, isTopicBannedForRole, DepthLadder, CompetencyMapItem } from '../../data/taxonomy/rolePacks';
import { computePlanHash } from './questionFingerprint';

export type ThreadKind = 'project' | 'skill' | 'role_competency' | 'behavioural';
export type ThreadStatus = 'untouched' | 'opened' | 'explored' | 'exhausted' | 'skipped' | 'complained';

export interface InterviewThread {
  id: string;
  kind: ThreadKind;
  title: string;
  sourceLabel: string; // e.g. "From your resume: UltraLLM 70B", "Skill: PyTorch", "Role Focus: Data Leakage"
  resumeEvidenceSnippet?: string; // Server-verified verbatim from candidate's resume
  whyItMatters: string;
  depthLadder: DepthLadder;
  status: ThreadStatus;
  turnsSpent: number;
  probingAngles: string[];
  complaintReason?: string;
}

export interface InterviewBrief {
  briefId: string;
  sessionId: string;
  targetRole: string;
  roleFamily: RoleFamily;
  experienceLevel: 'junior' | 'mid' | 'senior' | 'staff';
  durationMinutes: number;
  threads: InterviewThread[];
  bannedTopics: string[];
  isThinResume: boolean;
  weights: {
    projectsPercent: number; // ~60%
    skillsPercent: number;   // ~25%
    scenariosPercent: number;// ~10%
    behaviouralPercent: number;// ~5%
  };
  planHash: string;
  createdAt: string;
}

/**
 * Builds an Interview Brief from the confirmed Candidate Profile, Role Pack, Level, and Duration.
 */
export function buildInterviewBrief(params: {
  sessionId: string;
  profile?: CandidateProfile | null;
  roleTitle?: string;
  experienceLevel?: string;
  durationMinutes?: number;
}): InterviewBrief {
  const sessionId = params.sessionId || `s-${Date.now()}`;
  const rawRole = (params.roleTitle || params.profile?.roleFamily || 'AI / Machine Learning').toLowerCase();
  
  // Infer RoleFamily
  let roleFamily: RoleFamily = 'general';
  if (rawRole.includes('ml') || rawRole.includes('machine learning') || rawRole.includes('ai') || rawRole.includes('researcher')) {
    roleFamily = 'ai_ml';
  } else if (rawRole.includes('front')) {
    roleFamily = 'software_frontend';
  } else if (rawRole.includes('data')) {
    roleFamily = 'data_engineering';
  } else if (rawRole.includes('devops') || rawRole.includes('cloud') || rawRole.includes('sre')) {
    roleFamily = 'devops_cloud';
  } else if (rawRole.includes('product')) {
    roleFamily = 'product_management';
  } else if (rawRole.includes('back') || rawRole.includes('system') || rawRole.includes('software')) {
    roleFamily = 'software_backend';
  }

  const rolePack = getRolePack(roleFamily);
  const rawLevel = (
    params.experienceLevel ||
    (params.profile && params.profile?.seniorityEstimate === 'senior' || params.profile?.seniorityEstimate === 'staff_plus' ? 'senior' : 'mid') ||
    'senior'
  ).toLowerCase();
  const level: 'junior' | 'mid' | 'senior' | 'staff' = 
    rawLevel.includes('staff') || rawLevel.includes('principal') || rawLevel.includes('lead')
      ? 'staff'
      : rawLevel.includes('senior')
      ? 'senior'
      : rawLevel.includes('mid')
      ? 'mid'
      : 'junior';

  const durationMinutes = params.durationMinutes || 30;
  const profile = params.profile;
  const isThinResume = !profile || (profile.projects.length === 0 && profile.skills.length <= 1);

  const threads: InterviewThread[] = [];

  // 1. Projects Threads (Target ~60% weighting if projects exist)
  const validProjects = (profile?.projects || []).filter(
    (p) => p.title && !isTopicBannedForRole(p.title, roleFamily)
  );

  validProjects.forEach((proj, idx) => {
    threads.push({
      id: `thread-proj-${idx + 1}`,
      kind: 'project',
      title: proj.title,
      sourceLabel: `From your resume: ${proj.title}`,
      resumeEvidenceSnippet: proj.evidenceSnippet || proj.problem || proj.role || proj.title,
      whyItMatters: proj.problem 
        ? `Hands-on project work: ${proj.problem.slice(0, 120)}`
        : `Demonstrates candidate's architectural ownership on ${proj.title}.`,
      depthLadder: {
        junior: `Walk through implementation details of ${proj.title} and candidate's day-to-day contributions.`,
        mid: `Explore architectural decisions, key design choices, and tradeoffs encountered in ${proj.title}.`,
        senior: `Probe scaling bottlenecks, system failure modes, error analysis, and quantitative impact in ${proj.title}.`,
        staff: `Examine organizational scope, foundational technical bets, cross-system trade-offs, and what they would redesign in ${proj.title}.`,
      },
      status: 'untouched',
      turnsSpent: 0,
      probingAngles: [
        `What core problem was ${proj.title} solving, and why this technical approach over simpler baselines?`,
        `What was the hardest technical challenge or bottleneck hit during ${proj.title}?`,
        `How was performance and correctness measured, and what surprised you in the results?`,
        `If you were rebuilding ${proj.title} today with current tools, what would you architect differently?`,
      ],
    });
  });

  // 2. Skills Threads (Target ~25% weighting)
  const validSkills = (profile?.skills || []).filter(
    (s) => s.name && !isTopicBannedForRole(s.name, roleFamily)
  );

  validSkills.slice(0, 4).forEach((skill, idx) => {
    threads.push({
      id: `thread-skill-${idx + 1}`,
      kind: 'skill',
      title: skill.name,
      sourceLabel: `Skill on resume: ${skill.name}`,
      resumeEvidenceSnippet: skill.evidenceSnippet || `Verified candidate skill: ${skill.name}`,
      whyItMatters: `Practical depth, internal mechanics, and real-world production usage of ${skill.name}.`,
      depthLadder: {
        junior: `Basic syntax, standard APIs, and foundational patterns in ${skill.name}.`,
        mid: `Debugging tricky issues, performance nuances, and idioms in ${skill.name}.`,
        senior: `Internal engine mechanics, memory layout, optimization bottlenecks, and library limits in ${skill.name}.`,
        staff: `Platform-wide adoption, runtime profiling, custom extensions, and replacement criteria for ${skill.name}.`,
      },
      status: 'untouched',
      turnsSpent: 0,
      probingAngles: [
        `How have you pushed ${skill.name} to its limits in production?`,
        `What is a subtle bug or sharp edge in ${skill.name} that caught you off guard?`,
        `Under what conditions would you advise a team NOT to use ${skill.name}?`,
      ],
    });
  });

  // 3. Role Competency Scenarios (~10% weighting or primary if thin resume)
  const relevantCompetencies = rolePack.competencies.filter(
    (c: CompetencyMapItem) => !isTopicBannedForRole(c.name, roleFamily)
  );

  const competencyCount = isThinResume ? 5 : 2;
  relevantCompetencies.slice(0, competencyCount).forEach((comp: CompetencyMapItem, idx: number) => {
    threads.push({
      id: `thread-comp-${idx + 1}`,
      kind: 'role_competency',
      title: comp.name,
      sourceLabel: isThinResume ? `Role Pack Focus: ${comp.name}` : `Domain Anchor: ${comp.name}`,
      resumeEvidenceSnippet: isThinResume ? undefined : comp.description,
      whyItMatters: comp.description,
      depthLadder: comp.depthLadder,
      status: 'untouched',
      turnsSpent: 0,
      probingAngles: comp.probingAngles,
    });
  });

  // 4. Behavioural & Collaboration Thread (~5% weighting)
  threads.push({
    id: 'thread-behavioural-1',
    kind: 'behavioural',
    title: 'Engineering Trade-offs & Cross-Functional Alignment',
    sourceLabel: 'Engineering Leadership & Collaboration',
    whyItMatters: 'Handling ambiguous requirements, pushback from stakeholders, and technical disagreements.',
    depthLadder: {
      junior: 'Takes constructive feedback on code reviews and asks for help when blocked.',
      mid: 'Resolves technical disagreements with data and clearly communicates project risks.',
      senior: 'Drives consensus across teams, mentors others, and navigates technical debt trade-offs.',
      staff: 'Sets engineering standards, aligns business executives with technical realities, and leads through influence.',
    },
    status: 'untouched',
    turnsSpent: 0,
    probingAngles: [
      'Tell me about a time you strongly disagreed with a technical direction. How did you handle it and what was the outcome?',
      'How do you balance shipping fast versus maintaining architectural rigor under deadline pressure?',
    ],
  });

  const planHash = computePlanHash(
    threads.map((t) => ({ text: t.title, topic: t.kind }))
  );

  return {
    briefId: `brief-${sessionId}`,
    sessionId,
    targetRole: params.roleTitle || rolePack.displayName,
    roleFamily,
    experienceLevel: level,
    durationMinutes,
    threads,
    bannedTopics: rolePack.bannedTopics,
    isThinResume,
    weights: isThinResume
      ? { projectsPercent: 10, skillsPercent: 20, scenariosPercent: 60, behaviouralPercent: 10 }
      : { projectsPercent: 60, skillsPercent: 25, scenariosPercent: 10, behaviouralPercent: 5 },
    planHash,
    createdAt: new Date().toISOString(),
  };
}
