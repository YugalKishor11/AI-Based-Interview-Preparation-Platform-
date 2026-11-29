// src/shared/ai/styleGuard.ts
// Deterministic Style Guard & Question Format Variety Linter (Prompt 6E: E4)

export type QuestionFormat =
  | 'story_prompt'
  | 'walk_through'
  | 'what_was_hard'
  | 'surprise_or_failure'
  | 'trade_off_choice'
  | 'debugging_scenario'
  | 'teach_me_simply'
  | 'metrics_probe'
  | 'what_would_you_change'
  | 'scale_your_own_project'
  | 'ethics_or_limits'
  | 'quick_follow_up';

export const QUESTION_FORMATS: QuestionFormat[] = [
  'story_prompt',
  'walk_through',
  'what_was_hard',
  'surprise_or_failure',
  'trade_off_choice',
  'debugging_scenario',
  'teach_me_simply',
  'metrics_probe',
  'what_would_you_change',
  'scale_your_own_project',
  'ethics_or_limits',
  'quick_follow_up',
];

export const BANNED_PRAISE_WORDS = [
  'excellent',
  'perfect',
  'correct',
  'congratulations',
  'great answer',
  'good answer',
  'brilliant',
  'outstanding',
  'superb',
  'flawless',
  'exceptional',
  'spot on',
  'terrific',
  'magnificent',
];

export const BANNED_DEFENSIVE_PHRASES = [
  'that was off-track',
  'that response was a bit off-track',
  "that's not what i asked",
  'core fundamentals we need to evaluate',
  "let's pivot away",
  "since you'd rather",
  'you should know this',
  'as an engineer you must',
  'that is incorrect',
  'that is wrong',
  'you failed to explain',
];

export interface StyleLinterResult {
  isValid: boolean;
  violations: string[];
  cleanedText: string;
  detectedFormat: QuestionFormat;
  sentenceCount: number;
  wordCount: number;
  questionSentenceLength: number;
}

/**
 * Splits text into sentences respecting abbreviations.
 */
export function splitSentences(text: string): string[] {
  if (!text) return [];
  // Clean markdown and quotes first
  const clean = text
    .replace(/[*_#`]/g, '')
    .replace(/["“”'‘’]/g, '')
    .trim();

  // Match sentences ending in punctuation
  const matches = clean.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g);
  if (!matches) return [clean];
  return matches.map((s) => s.trim()).filter(Boolean);
}

/**
 * Classifies the format of an interviewer question.
 */
export function classifyQuestionFormat(questionSentence: string): QuestionFormat {
  const lower = questionSentence.toLowerCase();

  if (/what was hard|biggest challenge|bottleneck|where did (it|you) struggle/i.test(lower)) {
    return 'what_was_hard';
  }
  if (/surprise|unexpected|fail|crash|bug|out of memory/i.test(lower)) {
    return 'surprise_or_failure';
  }
  if (/trade-off|tradeoff|versus|vs|choose .* over|balance/i.test(lower)) {
    return 'trade_off_choice';
  }
  if (/how (did|would) you (measure|evaluate|benchmark)|metric|f1|loss|accuracy|p99/i.test(lower)) {
    return 'metrics_probe';
  }
  if (/rebuild|change|differently|redesign|hindsight/i.test(lower)) {
    return 'what_would_you_change';
  }
  if (/walk me through|step by step|how does .* work/i.test(lower)) {
    return 'walk_through';
  }
  if (/explain (simply|to a)|at a high level|in plain terms/i.test(lower)) {
    return 'teach_me_simply';
  }
  if (/scale|grow|10x|100x|production traffic|heavy load/i.test(lower)) {
    return 'scale_your_own_project';
  }
  if (/debug|triage|root cause|reproduce/i.test(lower)) {
    return 'debugging_scenario';
  }
  if (/ethic|bias|privacy|fairness|leakage|hallucination/i.test(lower)) {
    return 'ethics_or_limits';
  }
  if (/what was the (problem|goal|story)|tell me about the inception/i.test(lower)) {
    return 'story_prompt';
  }
  return 'quick_follow_up';
}

/**
 * Deterministic Style Linter on every reply (per sentence while streaming and whole message).
 */
export function lintInterviewerReply(params: {
  text: string;
  isClosingTurn?: boolean;
  recentAiOpeners?: string[];
  sessionQuestionsHistory?: string[];
  lastQuestionFormat?: QuestionFormat;
}): StyleLinterResult {
  const violations: string[] = [];
  let cleaned = params.text
    .replace(/[*_#`]/g, '')
    .replace(/["“”'‘’]/g, '')
    .trim();

  // 1. Remove inflated praise words
  for (const praise of BANNED_PRAISE_WORDS) {
    const regex = new RegExp(`\\b${praise}\\b`, 'gi');
    if (regex.test(cleaned)) {
      violations.push(`Banned evaluative/praise phrase: "${praise}"`);
      cleaned = cleaned.replace(regex, '').replace(/\s{2,}/g, ' ').trim();
    }
  }

  // 2. Reject defensive / judgmental phrases
  for (const defensive of BANNED_DEFENSIVE_PHRASES) {
    if (cleaned.toLowerCase().includes(defensive)) {
      violations.push(`Banned defensive/judgmental phrase: "${defensive}"`);
      cleaned = cleaned.replace(new RegExp(defensive, 'gi'), '').replace(/\s{2,}/g, ' ').trim();
    }
  }

  const sentences = splitSentences(cleaned);
  const words = cleaned.split(/\s+/).filter(Boolean);
  const sentenceCount = sentences.length;
  const wordCount = words.length;

  // Max 3 sentences and ~50 words
  if (!params.isClosingTurn && sentenceCount > 3) {
    violations.push(`Exceeded 3 sentences (${sentenceCount} sentences detected)`);
  }
  if (!params.isClosingTurn && wordCount > 55) {
    violations.push(`Exceeded 50 words (${wordCount} words detected)`);
  }

  // Question mark rule: exactly one question mark unless closing turn
  const qMarkCount = (cleaned.match(/\?/g) || []).length;
  if (!params.isClosingTurn) {
    if (qMarkCount === 0) {
      violations.push('Missing question mark (must ask exactly one question)');
    } else if (qMarkCount > 1) {
      violations.push(`Stacked multi-part question (${qMarkCount} question marks detected)`);
    }
  }

  // Find the question sentence
  const questionSentence = sentences.find((s) => s.includes('?')) || sentences[sentences.length - 1] || '';
  const questionWords = questionSentence.split(/\s+/).filter(Boolean);
  const questionSentenceLength = questionWords.length;

  if (!params.isClosingTurn && questionSentenceLength > 28) {
    violations.push(`Question sentence too long (${questionSentenceLength} words > 25 limit)`);
  }

  // Check enumeration of 3 or more items in the question
  // e.g. "how do you handle X, Y, and Z?"
  if (/(?:[\w\s]+,\s+){2,}(?:and|or)\s+[\w\s]+\?/i.test(questionSentence)) {
    violations.push('Stacked enumeration in question (exam-style 3+ items list)');
  }

  // Opener freshness: check first 2 words against recent AI openers
  const firstTwoWords = words.slice(0, 2).join(' ').toLowerCase();
  if (params.recentAiOpeners && params.recentAiOpeners.length > 0) {
    const isRepeatedOpener = params.recentAiOpeners.slice(-5).some((op) => op.toLowerCase() === firstTwoWords);
    if (isRepeatedOpener) {
      violations.push(`Repeated opener within last 5 AI messages: "${firstTwoWords}"`);
    }
  }

  // Format classification
  const detectedFormat = classifyQuestionFormat(questionSentence);
  if (params.lastQuestionFormat && detectedFormat === params.lastQuestionFormat) {
    // If format is repeated, flag violation
    violations.push(`Consecutive question format repeated: "${detectedFormat}"`);
  }

  // Check for duplicate question in session
  if (params.sessionQuestionsHistory && questionSentence) {
    const normCurrent = questionSentence.toLowerCase().replace(/[^a-z0-9]/g, '');
    for (const pastQ of params.sessionQuestionsHistory) {
      const normPast = pastQ.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (normCurrent.length > 10 && (normPast.includes(normCurrent) || normCurrent.includes(normPast))) {
        violations.push(`Near-duplicate question in session: "${questionSentence.slice(0, 40)}..."`);
        break;
      }
    }
  }

  return {
    isValid: violations.length === 0,
    violations,
    cleanedText: cleaned,
    detectedFormat,
    sentenceCount,
    wordCount,
    questionSentenceLength,
  };
}

/**
 * Formats a clean safe recovery reply grounded in candidate's project.
 */
export function buildGroundedSafeReply(projectTitle: string, format: QuestionFormat = 'story_prompt'): string {
  switch (format) {
    case 'what_was_hard':
      return `That makes sense. In ${projectTitle}, what was the most difficult bottleneck you encountered?`;
    case 'metrics_probe':
      return `Got it. How did you measure performance in ${projectTitle}, and what were the key numbers?`;
    case 'trade_off_choice':
      return `Understood. What technical trade-off did you have to make while building ${projectTitle}?`;
    case 'walk_through':
      return `Sure thing! Could you walk me through the architecture of ${projectTitle} and what you owned?`;
    case 'surprise_or_failure':
      return `Interesting. Did you run into any unexpected failures or edge cases in ${projectTitle}?`;
    default:
      return `Fair enough! Let's focus on your actual work. What was the core problem you solved in ${projectTitle}?`;
  }
}
