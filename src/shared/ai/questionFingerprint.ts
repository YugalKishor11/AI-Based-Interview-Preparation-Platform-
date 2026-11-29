// src/shared/ai/questionFingerprint.ts
// Question fingerprinting and anti-staleness variety calculator (Prompt 6D: D4)

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from',
  'has', 'he', 'in', 'is', 'it', 'its', 'of', 'on', 'that', 'the',
  'to', 'was', 'were', 'will', 'with', 'you', 'your', 'how', 'what',
  'can', 'could', 'would', 'when', 'where', 'why', 'who', 'which'
]);

/**
 * Normalizes question text to a canonical token multiset string
 */
export function normalizeQuestionTokens(text: string): string[] {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

/**
 * Computes a deterministic normalized fingerprint for a question
 */
export function computeQuestionFingerprint(text: string, topic = ''): string {
  const tokens = normalizeQuestionTokens(`${topic} ${text}`);
  const uniqueSorted = Array.from(new Set(tokens)).sort();
  // Simple deterministic 32-bit FNV-1a hash
  let hash = 2166136261;
  const key = uniqueSorted.slice(0, 15).join('_');
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return `qfp_${(hash >>> 0).toString(16)}`;
}

/**
 * Computes a unique plan hash from an array of questions
 */
export function computePlanHash(questions: Array<{ text: string; topic?: string }>): string {
  const fingerprints = questions.map((q) => computeQuestionFingerprint(q.text, q.topic || ''));
  const combined = fingerprints.sort().join(':');
  let hash = 2166136261;
  for (let i = 0; i < combined.length; i++) {
    hash ^= combined.charCodeAt(i);
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return `plan_${(hash >>> 0).toString(16)}`;
}

/**
 * Calculates variety ratio between two plans: 1.0 means completely fresh, 0.0 means identical.
 */
export function calculatePlanVariety(planA: string[], planB: string[]): number {
  if (!planA || !planB || planA.length === 0 || planB.length === 0) return 1.0;
  const setA = new Set(planA);
  let overlap = 0;
  for (const item of planB) {
    if (setA.has(item)) overlap++;
  }
  return 1 - overlap / Math.max(planA.length, planB.length);
}

