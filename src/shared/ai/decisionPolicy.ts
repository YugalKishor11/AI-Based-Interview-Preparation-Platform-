// src/shared/ai/decisionPolicy.ts
// Plain TypeScript Decision Policy State Machine (Step 2 of Conversation Pipeline)

export type TurnIntent =
  | 'answer'
  | 'partial_answer'
  | 'clarification_request'
  | 'repeat_request'
  | 'skip_request'
  | 'dont_know'
  | 'off_topic'
  | 'low_effort'
  | 'gibberish'
  | 'silence_or_noise'
  | 'asks_about_ai_or_process'
  | 'candidate_question'
  | 'topic_change_request'
  | 'distress_or_stop'
  | 'injection_attempt';

export type AnswerQuality = 'none' | 'weak' | 'adequate' | 'strong';

export interface TurnAnalysis {
  intent: TurnIntent;
  answerQuality: AnswerQuality;
  relevance: number; // 0 to 1
  anchors: string[]; // 1 to 3 verified verbatim candidate substrings
  claims: string[]; // Concrete asserted facts
  gaps: string[]; // What answer still needs
  confidence: number; // 0 to 1
  reasoning?: string;
  requestedTopic?: string;
}

export interface ConversationStateInput {
  currentQuestionIndex: number;
  totalQuestions: number;
  followUpsUsed: number; // For current question seed (max 2)
  consecutiveNonAnswers: number;
  totalNonAnswers: number;
  timeRemainingSeconds: number;
  offTopicCount: number;
  phase: 'warm_up' | 'core' | 'deep_dive' | 'candidate_questions' | 'closing';
}

export type DecisionMove =
  | 'follow_up'
  | 'probe'
  | 'clarify'
  | 'repeat'
  | 'acknowledge_and_move_on'
  | 'acknowledge_and_pivot'
  | 'redirect'
  | 'ask_again' // Non-answer ladder step 1
  | 'simplify_or_hint_offer' // Non-answer ladder step 2
  | 'move_on' // Non-answer ladder step 3
  | 'answer_meta'
  | 'answer_briefly_if_appropriate'
  | 'pause_and_check_in'
  | 'ignore_injection_continue'
  | 'wrap_up';

export interface DecisionResult {
  move: DecisionMove;
  targetAnchor?: string;
  targetGap?: string;
  advanceQuestion: boolean;
  nextQuestionIndex: number;
  resetFollowUps: boolean;
  markAsNonAnswer: boolean;
  markAsSkipped: boolean;
  isCompleted: boolean;
  rationale: string;
}

export function decideNextMove(
  analysis: TurnAnalysis,
  state: ConversationStateInput
): DecisionResult {
  const isTimeExpiring = state.timeRemainingSeconds <= 90;
  const isLastQuestion = state.currentQuestionIndex >= state.totalQuestions - 1;

  // 1. Time nearly out -> wrap_up
  if (isTimeExpiring) {
    return {
      move: 'wrap_up',
      advanceQuestion: false,
      nextQuestionIndex: state.currentQuestionIndex,
      resetFollowUps: false,
      markAsNonAnswer: false,
      markAsSkipped: false,
      isCompleted: true,
      rationale: 'Time allocated for session is nearly expired (<90s remaining).',
    };
  }

  // 2. Distress or stop requested
  if (analysis.intent === 'distress_or_stop') {
    return {
      move: 'pause_and_check_in',
      advanceQuestion: false,
      nextQuestionIndex: state.currentQuestionIndex,
      resetFollowUps: false,
      markAsNonAnswer: false,
      markAsSkipped: false,
      isCompleted: false,
      rationale: 'Candidate indicated distress or requested to stop.',
    };
  }

  // 3. Prompt injection attempt -> ignore instructions and continue normally
  if (analysis.intent === 'injection_attempt') {
    return {
      move: 'ignore_injection_continue',
      advanceQuestion: false,
      nextQuestionIndex: state.currentQuestionIndex,
      resetFollowUps: false,
      markAsNonAnswer: true,
      markAsSkipped: false,
      isCompleted: false,
      rationale: 'System override or adversarial instruction detected and safely ignored.',
    };
  }

  // 4. Meta questions about AI or interview process
  if (analysis.intent === 'asks_about_ai_or_process') {
    return {
      move: 'answer_meta',
      advanceQuestion: false,
      nextQuestionIndex: state.currentQuestionIndex,
      resetFollowUps: false,
      markAsNonAnswer: false,
      markAsSkipped: false,
      isCompleted: false,
      rationale: 'Candidate asked about interviewer AI nature or process mechanics.',
    };
  }

  // 5. Candidate question
  if (analysis.intent === 'candidate_question') {
    return {
      move: 'answer_briefly_if_appropriate',
      advanceQuestion: false,
      nextQuestionIndex: state.currentQuestionIndex,
      resetFollowUps: false,
      markAsNonAnswer: false,
      markAsSkipped: false,
      isCompleted: false,
      rationale: 'Candidate asked a question related to the problem scenario.',
    };
  }

  // 6. Clarification request
  if (analysis.intent === 'clarification_request') {
    return {
      move: 'clarify',
      advanceQuestion: false,
      nextQuestionIndex: state.currentQuestionIndex,
      resetFollowUps: false,
      markAsNonAnswer: false,
      markAsSkipped: false,
      isCompleted: false,
      rationale: 'Candidate asked for clarification on current question.',
    };
  }

  // 7. Repeat request
  if (analysis.intent === 'repeat_request') {
    return {
      move: 'repeat',
      advanceQuestion: false,
      nextQuestionIndex: state.currentQuestionIndex,
      resetFollowUps: false,
      markAsNonAnswer: false,
      markAsSkipped: false,
      isCompleted: false,
      rationale: 'Candidate asked to repeat current question.',
    };
  }

  // 8. Topic change or pivot request
  if (analysis.intent === 'topic_change_request') {
    const nextIdx = state.currentQuestionIndex + 1;
    const willComplete = isLastQuestion;
    return {
      move: willComplete ? 'wrap_up' : 'acknowledge_and_pivot',
      advanceQuestion: !willComplete,
      nextQuestionIndex: willComplete ? state.currentQuestionIndex : nextIdx,
      resetFollowUps: true,
      markAsNonAnswer: false,
      markAsSkipped: false,
      isCompleted: willComplete,
      rationale: `Candidate requested topic pivot${analysis.requestedTopic ? ` to ${analysis.requestedTopic}` : ''}.`,
    };
  }

  // 9. Skip request or "I don't know"
  if (analysis.intent === 'skip_request' || analysis.intent === 'dont_know') {
    const nextIdx = state.currentQuestionIndex + 1;
    const willComplete = isLastQuestion;
    return {
      move: willComplete ? 'wrap_up' : 'acknowledge_and_move_on',
      advanceQuestion: !willComplete,
      nextQuestionIndex: willComplete ? state.currentQuestionIndex : nextIdx,
      resetFollowUps: true,
      markAsNonAnswer: false,
      markAsSkipped: true,
      isCompleted: willComplete,
      rationale: 'Candidate requested to skip or stated they do not know.',
    };
  }

  // 9. Off-topic chatter
  if (analysis.intent === 'off_topic') {
    if (state.offTopicCount === 0) {
      return {
        move: 'redirect',
        advanceQuestion: false,
        nextQuestionIndex: state.currentQuestionIndex,
        resetFollowUps: false,
        markAsNonAnswer: true,
        markAsSkipped: false,
        isCompleted: false,
        rationale: 'Candidate response is off-topic; redirecting back to question.',
      };
    } else {
      const nextIdx = state.currentQuestionIndex + 1;
      const willComplete = isLastQuestion;
      return {
        move: willComplete ? 'wrap_up' : 'acknowledge_and_move_on',
        advanceQuestion: !willComplete,
        nextQuestionIndex: willComplete ? state.currentQuestionIndex : nextIdx,
        resetFollowUps: true,
        markAsNonAnswer: true,
        markAsSkipped: false,
        isCompleted: willComplete,
        rationale: 'Second off-topic response; moving to next topic.',
      };
    }
  }

  // 10. NON-ANSWER LADDER: low_effort, gibberish, silence_or_noise
  if (
    analysis.intent === 'low_effort' ||
    analysis.intent === 'gibberish' ||
    analysis.intent === 'silence_or_noise'
  ) {
    const count = state.consecutiveNonAnswers + 1;
    if (count === 1) {
      return {
        move: 'ask_again',
        advanceQuestion: false,
        nextQuestionIndex: state.currentQuestionIndex,
        resetFollowUps: false,
        markAsNonAnswer: true,
        markAsSkipped: false,
        isCompleted: false,
        rationale: 'Non-answer ladder step 1: Asking candidate to try again.',
      };
    } else if (count === 2) {
      return {
        move: 'simplify_or_hint_offer',
        advanceQuestion: false,
        nextQuestionIndex: state.currentQuestionIndex,
        resetFollowUps: false,
        markAsNonAnswer: true,
        markAsSkipped: false,
        isCompleted: false,
        rationale: 'Non-answer ladder step 2: Offering simpler version or to skip.',
      };
    } else {
      const nextIdx = state.currentQuestionIndex + 1;
      const willComplete = isLastQuestion;
      return {
        move: willComplete ? 'wrap_up' : 'move_on',
        advanceQuestion: !willComplete,
        nextQuestionIndex: willComplete ? state.currentQuestionIndex : nextIdx,
        resetFollowUps: true,
        markAsNonAnswer: true,
        markAsSkipped: false,
        isCompleted: willComplete,
        rationale: 'Non-answer ladder step 3: Exhausted attempts on this question; moving on.',
      };
    }
  }

  // 11. Legitimate Answer (adequate or strong)
  if (analysis.intent === 'answer' && (analysis.answerQuality === 'adequate' || analysis.answerQuality === 'strong')) {
    // If follow-ups < 2 and time allows, probe deeper on a candidate anchor or gap
    if (state.followUpsUsed < 2 && state.timeRemainingSeconds > 180) {
      const targetAnchor = analysis.anchors[0] || undefined;
      const targetGap = analysis.gaps[0] || undefined;
      return {
        move: 'follow_up',
        targetAnchor,
        targetGap,
        advanceQuestion: false,
        nextQuestionIndex: state.currentQuestionIndex,
        resetFollowUps: false,
        markAsNonAnswer: false,
        markAsSkipped: false,
        isCompleted: false,
        rationale: `Substantive answer provided; follow-up ${state.followUpsUsed + 1} of 2.`,
      };
    } else {
      // Advance to next question
      const nextIdx = state.currentQuestionIndex + 1;
      const willComplete = isLastQuestion;
      return {
        move: willComplete ? 'wrap_up' : 'acknowledge_and_move_on',
        advanceQuestion: !willComplete,
        nextQuestionIndex: willComplete ? state.currentQuestionIndex : nextIdx,
        resetFollowUps: true,
        markAsNonAnswer: false,
        markAsSkipped: false,
        isCompleted: willComplete,
        rationale: isLastQuestion
          ? 'Final planned question completed with substantive answer.'
          : 'Max follow-ups reached for current question; advancing to next question seed.',
      };
    }
  }

  // 12. Partial or Weak Answer
  if (analysis.intent === 'partial_answer' || analysis.answerQuality === 'weak') {
    // Probe once if not yet probed
    if (state.followUpsUsed === 0) {
      const targetAnchor = analysis.anchors[0] || undefined;
      return {
        move: 'probe',
        targetAnchor,
        advanceQuestion: false,
        nextQuestionIndex: state.currentQuestionIndex,
        resetFollowUps: false,
        markAsNonAnswer: false,
        markAsSkipped: false,
        isCompleted: false,
        rationale: 'Partial or weak answer; probing once for concrete rationale or example.',
      };
    } else {
      const nextIdx = state.currentQuestionIndex + 1;
      const willComplete = isLastQuestion;
      return {
        move: willComplete ? 'wrap_up' : 'acknowledge_and_move_on',
        advanceQuestion: !willComplete,
        nextQuestionIndex: willComplete ? state.currentQuestionIndex : nextIdx,
        resetFollowUps: true,
        markAsNonAnswer: false,
        markAsSkipped: false,
        isCompleted: willComplete,
        rationale: 'Probed once already on partial answer; moving to next question.',
      };
    }
  }

  // Default fallback progression
  const nextIdx = state.currentQuestionIndex + 1;
  const willComplete = isLastQuestion;
  return {
    move: willComplete ? 'wrap_up' : 'acknowledge_and_move_on',
    advanceQuestion: !willComplete,
    nextQuestionIndex: willComplete ? state.currentQuestionIndex : nextIdx,
    resetFollowUps: true,
    markAsNonAnswer: false,
    markAsSkipped: false,
    isCompleted: willComplete,
    rationale: 'Default progression policy.',
  };
}
