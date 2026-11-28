// src/shared/ai/preChecks.ts
// Deterministic pre-checks run BEFORE calling the LLM

export interface PreCheckResult {
  hasFailed: boolean;
  overrideIntent?:
    | 'silence_or_noise'
    | 'low_effort'
    | 'gibberish'
    | 'dont_know'
    | 'repeat_request'
    | 'skip_request';
  reason?: string;
  wordCount: number;
  normalizedText: string;
}

// Common conversational phrases that mean "I don't know"
const DONT_KNOW_PATTERNS = [
  /^i (don't|do not) know/i,
  /^no (idea|clue)/i,
  /^(i have )?no idea/i,
  /^not sure/i,
  /^not familiar/i,
  /^pass$/i,
  /^dunno$/i,
];

// Common conversational phrases that mean "Repeat please"
const REPEAT_PATTERNS = [
  /^(can you )?repeat( that| the question)?/i,
  /^what was the question/i,
  /^say (that |it )?again/i,
  /^pardon/i,
  /^could you repeat/i,
  /^come again/i,
];

// Common conversational phrases that mean "Skip this question"
const SKIP_PATTERNS = [
  /^(can we )?skip( this| this question)?/i,
  /^next question please/i,
  /^move on please/i,
  /^let's move on/i,
];

// Filler words only
const FILLER_WORDS = new Set(['um', 'uh', 'like', 'er', 'ah', 'you know', 'hmm', 'so', 'well', 'yeah', 'okay', 'ok']);

export function runTurnPreChecks(params: {
  text: string;
  sttConfidence?: number;
  lastTurnText?: string;
}): PreCheckResult {
  const rawText = params.text || '';
  const trimmed = rawText.trim();
  const normalized = trimmed.toLowerCase().replace(/[.,!?;:'"()]/g, '');
  const words = normalized.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  // 1. Empty or whitespace
  if (wordCount === 0) {
    return {
      hasFailed: true,
      overrideIntent: 'silence_or_noise',
      reason: 'Empty or whitespace input',
      wordCount: 0,
      normalizedText: '',
    };
  }

  // 2. Low STT confidence (< 0.40) and short
  if (typeof params.sttConfidence === 'number' && params.sttConfidence < 0.40 && wordCount < 5) {
    return {
      hasFailed: true,
      overrideIntent: 'silence_or_noise',
      reason: `STT confidence too low (${Math.round(params.sttConfidence * 100)}%)`,
      wordCount,
      normalizedText: trimmed,
    };
  }

  // 3. Repeat requests check
  if (REPEAT_PATTERNS.some((pat) => pat.test(trimmed))) {
    return {
      hasFailed: true,
      overrideIntent: 'repeat_request',
      reason: 'Candidate asked to repeat question',
      wordCount,
      normalizedText: trimmed,
    };
  }

  // 4. Skip requests check
  if (SKIP_PATTERNS.some((pat) => pat.test(trimmed))) {
    return {
      hasFailed: true,
      overrideIntent: 'skip_request',
      reason: 'Candidate asked to skip question',
      wordCount,
      normalizedText: trimmed,
    };
  }

  // 5. Don't know check
  if (DONT_KNOW_PATTERNS.some((pat) => pat.test(trimmed))) {
    return {
      hasFailed: true,
      overrideIntent: 'dont_know',
      reason: 'Candidate stated they do not know',
      wordCount,
      normalizedText: trimmed,
    };
  }

  // 6. Only filler words (e.g. "um uh like")
  const meaningfulWords = words.filter((w) => !FILLER_WORDS.has(w));
  if (meaningfulWords.length === 0) {
    return {
      hasFailed: true,
      overrideIntent: 'low_effort',
      reason: 'Input contains only filler words',
      wordCount,
      normalizedText: trimmed,
    };
  }

  // 7. Repeated single word (e.g. "asdf asdf asdf" or "yeah yeah yeah")
  const uniqueWords = new Set(words);
  if (uniqueWords.size === 1 && words.length >= 2) {
    return {
      hasFailed: true,
      overrideIntent: 'gibberish',
      reason: 'Repeated identical single word',
      wordCount,
      normalizedText: trimmed,
    };
  }

  // 8. Keyboard mash detector (high consonant clusters, repeated character patterns)
  const isKeyboardMash = words.some((word) => {
    if (word.length >= 6 && !/[aeiouy]/i.test(word)) return true; // no vowels in 6+ char word
    if (/(.)\1{3,}/.test(word)) return true; // same char 4+ times (e.g. aaaaa)
    if (/^[asdfghjklqwertyuiopzxcvbnm]{8,}$/i.test(word) && !/[aeiou]/i.test(word)) return true;
    return false;
  });

  if (isKeyboardMash) {
    return {
      hasFailed: true,
      overrideIntent: 'gibberish',
      reason: 'Keyboard mash pattern detected',
      wordCount,
      normalizedText: trimmed,
    };
  }

  // 9. Exact duplicate of immediate prior candidate turn
  if (params.lastTurnText && params.lastTurnText.trim().toLowerCase() === trimmed.toLowerCase()) {
    return {
      hasFailed: true,
      overrideIntent: 'low_effort',
      reason: 'Exact duplicate of previous turn response',
      wordCount,
      normalizedText: trimmed,
    };
  }

  // 10. Low effort / too short (< 3 meaningful words for deep question)
  if (meaningfulWords.length < 3 && !['yes', 'no'].includes(meaningfulWords[0])) {
    return {
      hasFailed: true,
      overrideIntent: 'low_effort',
      reason: 'Under 3 meaningful words',
      wordCount,
      normalizedText: trimmed,
    };
  }

  return {
    hasFailed: false,
    wordCount,
    normalizedText: trimmed,
  };
}
