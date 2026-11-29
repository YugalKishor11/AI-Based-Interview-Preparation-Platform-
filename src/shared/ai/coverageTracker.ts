// src/shared/ai/coverageTracker.ts
// Coverage Tracker & Thread Transition Engine (Prompt 6E: E1)
// Tracks thread progress, updates status based on candidate answers, and provides advisory next-thread hints.

import { InterviewBrief, InterviewThread, ThreadStatus } from './interviewBrief';

export interface CoverageState {
  sessionId: string;
  activeThreadId: string;
  threads: InterviewThread[];
  rollingSummary: string[];
  complaintBlocklist: string[];
  turnsCompleted: number;
  lastIntent?: string;
  consecutiveOffTopicTurns: number;
}

export interface TurnCoverageUpdateInput {
  intent: string;
  answerQuality: 'none' | 'weak' | 'adequate' | 'strong';
  verbatimAnchors: string[];
  claims: string[];
  threadTouchedId?: string;
  candidateText: string;
  aiSpokenReply: string;
  complaintFlag?: boolean;
}

/**
 * Creates the initial coverage state from an Interview Brief.
 */
export function createInitialCoverage(brief: InterviewBrief): CoverageState {
  const firstProjectThread = brief.threads.find((t) => t.kind === 'project');
  const initialThread = firstProjectThread || brief.threads[0];

  const threads = brief.threads.map((t) => {
    if (initialThread && t.id === initialThread.id) {
      return { ...t, status: 'opened' as ThreadStatus };
    }
    return { ...t };
  });

  return {
    sessionId: brief.sessionId,
    activeThreadId: initialThread ? initialThread.id : 'thread-1',
    threads,
    rollingSummary: [],
    complaintBlocklist: [...brief.bannedTopics],
    turnsCompleted: 0,
    consecutiveOffTopicTurns: 0,
  };
}

/**
 * Suggests the next thread to cover.
 * The conversational brain may follow the candidate's lead, but this hint is advisory.
 */
export function getNextThreadHint(state: CoverageState, brief: InterviewBrief): InterviewThread | null {
  const availableThreads = state.threads.filter((t) => {
    if (t.status === 'exhausted' || t.status === 'skipped' || t.status === 'complained') {
      return false;
    }
    const isBlocklisted = state.complaintBlocklist.some((banned) =>
      t.title.toLowerCase().includes(banned.toLowerCase()) ||
      banned.toLowerCase().includes(t.title.toLowerCase())
    );
    return !isBlocklisted;
  });

  if (availableThreads.length === 0) {
    // If all exhausted, allow re-visiting explored project threads for deeper angles
    const fallbackProjects = state.threads.filter(
      (t) => t.kind === 'project' && t.status !== 'complained' && t.status !== 'skipped'
    );
    return fallbackProjects[0] || null;
  }

  // 1. Prioritize untouched project threads first (60% weight)
  const untouchedProjects = availableThreads.filter((t) => t.kind === 'project' && t.status === 'untouched');
  if (untouchedProjects.length > 0) return untouchedProjects[0];

  // 2. Opened project threads that haven't been deeply explored yet (<2 turns)
  const activeProject = availableThreads.find((t) => t.id === state.activeThreadId && t.kind === 'project');
  if (activeProject && activeProject.turnsSpent < 2) return activeProject;

  // 3. Untouched skill threads
  const untouchedSkills = availableThreads.filter((t) => t.kind === 'skill' && t.status === 'untouched');
  if (untouchedSkills.length > 0) return untouchedSkills[0];

  // 4. Role competency scenarios
  const untouchedCompetencies = availableThreads.filter((t) => t.kind === 'role_competency' && t.status === 'untouched');
  if (untouchedCompetencies.length > 0) return untouchedCompetencies[0];

  // 5. Behavioral thread
  const behavioural = availableThreads.find((t) => t.kind === 'behavioural' && t.status === 'untouched');
  if (behavioural) return behavioural;

  // Fallback to any remaining untouched or opened thread
  return availableThreads[0];
}

/**
 * Updates coverage status after a conversation turn.
 */
export function updateCoverage(
  state: CoverageState,
  input: TurnCoverageUpdateInput,
  brief: InterviewBrief
): CoverageState {
  const currentActiveId = state.activeThreadId;
  const isOffDomainComplaint =
    input.intent === 'complaint_off_domain' ||
    input.complaintFlag ||
    /not related to my domain|outside my background|not my field|wrong domain/i.test(input.candidateText);

  const isAskAboutProject =
    input.intent === 'request_project_focus' ||
    /ask (me )?about my project|talk about my project|look at my project/i.test(input.candidateText);

  const isTopicChange =
    input.intent === 'topic_change_request' ||
    /can we (switch|do|move to|pivot)|next topic|another question/i.test(input.candidateText);

  let updatedBlocklist = [...state.complaintBlocklist];
  let nextActiveId = currentActiveId;

  // 1. Process candidate complaint or pushback
  if (isOffDomainComplaint) {
    const currentThread = state.threads.find((t) => t.id === currentActiveId);
    if (currentThread) {
      updatedBlocklist.push(currentThread.title.toLowerCase());
    }
    // Immediately shift to candidate's own verified project
    const safeProject = state.threads.find(
      (t) => t.kind === 'project' && t.status !== 'complained' && t.id !== currentActiveId
    );
    if (safeProject) {
      nextActiveId = safeProject.id;
    } else {
      const anyProject = state.threads.find((t) => t.kind === 'project');
      if (anyProject) nextActiveId = anyProject.id;
    }
  } else if (isAskAboutProject) {
    // Candidate specifically requested project focus
    const untouchedProj = state.threads.find(
      (t) => t.kind === 'project' && t.status === 'untouched'
    );
    const openedProj = state.threads.find((t) => t.kind === 'project');
    if (untouchedProj) {
      nextActiveId = untouchedProj.id;
    } else if (openedProj) {
      nextActiveId = openedProj.id;
    }
  } else if (isTopicChange) {
    // Find next untouched thread
    const hint = getNextThreadHint(state, brief);
    if (hint && hint.id !== currentActiveId) {
      nextActiveId = hint.id;
    }
  }

  // 2. Update thread turns & statuses
  const updatedThreads = state.threads.map((t) => {
    if (t.id === currentActiveId) {
      const turns = t.turnsSpent + 1;
      let newStatus: ThreadStatus = t.status;

      if (isOffDomainComplaint) {
        newStatus = 'complained';
      } else if (isTopicChange) {
        newStatus = 'skipped';
      } else if (turns >= 3 || (turns >= 2 && input.answerQuality === 'strong')) {
        newStatus = 'explored';
      } else if (newStatus === 'untouched') {
        newStatus = 'opened';
      }

      return {
        ...t,
        status: newStatus,
        turnsSpent: turns,
        complaintReason: isOffDomainComplaint ? input.candidateText.slice(0, 100) : t.complaintReason,
      };
    }

    if (t.id === nextActiveId && t.status === 'untouched') {
      return { ...t, status: 'opened' as ThreadStatus };
    }

    return { ...t };
  });

  // 3. Update rolling summary with claims & anchors
  const updatedSummary = [...state.rollingSummary];
  if (input.claims.length > 0) {
    updatedSummary.push(`Candidate claims on ${currentActiveId}: ${input.claims.join('; ')}`);
  } else if (input.verbatimAnchors.length > 0 && input.answerQuality !== 'none') {
    updatedSummary.push(`Mentioned: "${input.verbatimAnchors.join('", "')}"`);
  }
  // Keep rolling summary concise (last 6 items)
  if (updatedSummary.length > 6) {
    updatedSummary.shift();
  }

  return {
    sessionId: state.sessionId,
    activeThreadId: nextActiveId,
    threads: updatedThreads,
    rollingSummary: updatedSummary,
    complaintBlocklist: updatedBlocklist,
    turnsCompleted: state.turnsCompleted + 1,
    lastIntent: input.intent,
    consecutiveOffTopicTurns: isOffDomainComplaint ? state.consecutiveOffTopicTurns + 1 : 0,
  };
}

/**
 * Renders thread coverage progress for the UI status strip.
 * e.g. "Topic 2 · your UltraLLM 70B Distributed Pre-training"
 */
export function formatCurrentTopicBadge(state: CoverageState): {
  topicNumber: number;
  totalTopics: number;
  topicTitle: string;
  sourceLabel: string;
} {
  const activeThread = state.threads.find((t) => t.id === state.activeThreadId) || state.threads[0];
  const exploredOrActiveCount = state.threads.filter(
    (t) => t.status === 'opened' || t.status === 'explored' || t.status === 'exhausted'
  ).length;

  return {
    topicNumber: Math.max(1, exploredOrActiveCount),
    totalTopics: state.threads.length,
    topicTitle: activeThread?.title || 'System Architecture',
    sourceLabel: activeThread?.sourceLabel || 'From your resume',
  };
}
