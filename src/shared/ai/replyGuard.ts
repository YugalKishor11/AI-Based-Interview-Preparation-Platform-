// src/shared/ai/replyGuard.ts
// Step 4 of Conversation Pipeline: Deterministic Safety, Anti-Sycophancy & Quality Filter

import type { DecisionMove } from './decisionPolicy';

export interface GuardParams {
  rawReply: string;
  move: DecisionMove;
  targetAnchor?: string;
  targetGap?: string;
  candidateText?: string;
  askedQuestionsNormalized?: string[];
  nextQuestionSeedText?: string;
}

export interface GuardResult {
  sanitizedReply: string;
  modifications: string[];
  isGrounded: boolean;
  passedPraiseCheck: boolean;
}

// Banned sycophantic / flatter phrases (G0 zero-sycophancy policy)
const BANNED_PRAISE_PATTERNS = [
  /\bcongratulations\b/gi,
  /\bwell done\b/gi,
  /\bexcellent\b/gi,
  /\bperfect\b/gi,
  /\bamazing\b/gi,
  /\bgreat (answer|explanation|point|work|job|insight|example)\b/gi,
  /\bgreat\b/gi,
  /\byou're hired\b/gi,
  /\byou are hired\b/gi,
  /\bthat'?s (correct|right|spot on|perfect)\b/gi,
  /\byou nailed it\b/gi,
  /\bgood (job|work|answer|point)\b/gi,
  /\bnice (work|job|answer)\b/gi,
  /\bawesome\b/gi,
  /\bfantastic\b/gi,
  /\bsuperb\b/gi,
  /\bbrilliant\b/gi,
  /\bwonderful\b/gi,
  /\bvery good\b/gi,
  /\blove that\b/gi,
  /\bi love how you\b/gi,
  /\bimpressive\b/gi,
];

// Neutral conversational transitions
const NEUTRAL_REPLACEMENTS = ['Understood.', 'Thanks.', 'I see.', 'Got it.', 'Noted.'];

export function cleanPraisePhrases(text: string): { cleaned: string; modified: boolean } {
  let cleaned = text;
  let modified = false;

  for (const pattern of BANNED_PRAISE_PATTERNS) {
    if (pattern.test(cleaned)) {
      modified = true;
      cleaned = cleaned.replace(pattern, '').trim();
    }
  }

  if (modified) {
    // Clean up double punctuation or awkward leading commas
    cleaned = cleaned.replace(/^[,.\s!]+/, '').replace(/\s{2,}/g, ' ');
    // If empty after stripping, supply a neutral acknowledgment
    if (!cleaned || cleaned.length < 5) {
      cleaned = 'Understood.';
    }
  }

  return { cleaned, modified };
}

// Enforces exactly one question mark unless it's a wrap up or check in
export function enforceSingleQuestionMark(text: string, move: DecisionMove): string {
  if (move === 'wrap_up' || move === 'pause_and_check_in') {
    return text;
  }

  const qMarks = (text.match(/\?/g) || []).length;
  if (qMarks === 1) return text;

  if (qMarks === 0) {
    // If no question mark but ends with period, replace last period with question mark if it looks like a prompt
    if (text.endsWith('.')) {
      return text.slice(0, -1) + '?';
    }
    return text + '?';
  }

  // If multiple question marks, keep only the last question or replace earlier ones with commas / periods
  let seen = 0;
  const chars = text.split('');
  for (let i = chars.length - 1; i >= 0; i--) {
    if (chars[i] === '?') {
      seen++;
      if (seen > 1) {
        chars[i] = '.';
      }
    }
  }
  return chars.join('');
}

// Checks normalized similarity between two strings (trigram / Jaccard token overlap)
export function calculateTextSimilarity(a: string, b: string): number {
  const normA = a.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(Boolean);
  const normB = b.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(Boolean);
  if (normA.length === 0 || normB.length === 0) return 0;

  const setA = new Set(normA);
  const setB = new Set(normB);
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection++;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersection / union;
}

// Enforces grounding in candidate's actual words
export function enforceAnchorGrounding(
  reply: string,
  move: DecisionMove,
  targetAnchor?: string
): { reply: string; grounded: boolean } {
  if (move !== 'follow_up' && move !== 'probe') {
    return { reply, grounded: true };
  }

  if (!targetAnchor || targetAnchor.trim().length === 0) {
    return { reply, grounded: true };
  }

  const normReply = reply.toLowerCase();
  const anchorWords = targetAnchor.toLowerCase().split(/\s+/).filter((w) => w.length > 3);

  // Check if at least one meaningful word or verbatim substring from the anchor appears in the reply
  const hasVerbatim = normReply.includes(targetAnchor.toLowerCase().trim());
  const hasWordOverlap = anchorWords.some((w) => normReply.includes(w));

  if (hasVerbatim || hasWordOverlap) {
    return { reply, grounded: true };
  }

  // If ungrounded, prepend anchor context smoothly
  const sanitizedAnchor = targetAnchor.trim().replace(/[.,!?;:'"()]/g, '');
  const groundedReply = `Regarding "${sanitizedAnchor}", ${reply.charAt(0).toLowerCase() + reply.slice(1)}`;
  return { reply: groundedReply, grounded: false };
}

// Truncates to max 3 sentences and ~90 tokens
export function limitSentenceCount(text: string, maxSentences = 3): string {
  const sentences = text.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || [text];
  if (sentences.length <= maxSentences) return text;
  return sentences.slice(0, maxSentences).join('').trim();
}

export function guardReply(params: GuardParams): GuardResult {
  const modifications: string[] = [];
  let reply = params.rawReply.trim();

  // 1. Praise Check (anti-sycophancy)
  const praiseCheck = cleanPraisePhrases(reply);
  if (praiseCheck.modified) {
    reply = praiseCheck.cleaned;
    modifications.push('stripped_banned_praise');
  }

  // 2. Length control (max 3 sentences)
  const trimmedLength = limitSentenceCount(reply, 3);
  if (trimmedLength !== reply) {
    reply = trimmedLength;
    modifications.push('limited_to_three_sentences');
  }

  // 3. Question mark rule
  const qMarkEnforced = enforceSingleQuestionMark(reply, params.move);
  if (qMarkEnforced !== reply) {
    reply = qMarkEnforced;
    modifications.push('enforced_single_question_mark');
  }

  // 4. Anchor Grounding
  const anchorResult = enforceAnchorGrounding(reply, params.move, params.targetAnchor);
  reply = anchorResult.reply;
  if (!anchorResult.grounded) {
    modifications.push('injected_grounding_anchor');
  }

  // 5. Duplicate Question Check
  if (params.askedQuestionsNormalized && params.askedQuestionsNormalized.length > 0) {
    const isDuplicate = params.askedQuestionsNormalized.some(
      (asked) => calculateTextSimilarity(reply, asked) > 0.65
    );
    if (isDuplicate) {
      // Rephrase with next seed question or distinct phrasing
      if (params.nextQuestionSeedText) {
        reply = `Let's look at another aspect: ${params.nextQuestionSeedText}`;
      } else {
        reply = `Let's approach this differently: Can you elaborate on the architecture decisions you made?`;
      }
      modifications.push('replaced_duplicate_question');
    }
  }

  return {
    sanitizedReply: reply,
    modifications,
    isGrounded: anchorResult.grounded,
    passedPraiseCheck: !praiseCheck.modified,
  };
}
