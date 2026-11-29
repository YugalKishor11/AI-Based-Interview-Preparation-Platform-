// src/shared/audio/stt/speechDeduplication.ts
// Speech-to-Text boundary overlap deduplication and phrase echo filter (Prompt 6D: D6)

/**
 * Removes boundary repetitions, speech-recognition echo loops, and duplicated phrases
 * e.g. "can we do any other new question can we do any other new question" -> "can we do any other new question"
 * e.g. "it is done by testing it is done by testing" -> "it is done by testing"
 */
export function deduplicateSpeech(rawText: string): string {
  if (!rawText || rawText.trim().length === 0) return '';
  const text = rawText.trim().replace(/\s+/g, ' ');

  // 1. Exact half-string duplication check: "X X"
  const words = text.split(' ');
  if (words.length >= 4 && words.length % 2 === 0) {
    const half = words.length / 2;
    const firstHalf = words.slice(0, half).join(' ');
    const secondHalf = words.slice(half).join(' ');
    if (firstHalf.toLowerCase() === secondHalf.toLowerCase()) {
      return firstHalf;
    }
  }

  // 2. Sliding window n-gram repetition filter (phrase lengths from 2 to 12 words)
  let cleanWords = [...words];
  let changed = true;

  while (changed) {
    changed = false;
    const len = cleanWords.length;
    for (let phraseLen = Math.min(12, Math.floor(len / 2)); phraseLen >= 2; phraseLen--) {
      for (let i = 0; i <= len - 2 * phraseLen; i++) {
        const p1 = cleanWords.slice(i, i + phraseLen).join(' ').toLowerCase();
        const p2 = cleanWords.slice(i + phraseLen, i + 2 * phraseLen).join(' ').toLowerCase();
        if (p1 === p2) {
          cleanWords.splice(i + phraseLen, phraseLen);
          changed = true;
          break;
        }
      }
      if (changed) break;
    }
  }

  // 3. Remove immediately repeated single words (e.g. "testing testing" -> "testing")
  const deduped: string[] = [];
  for (let i = 0; i < cleanWords.length; i++) {
    const current = cleanWords[i];
    const prev = deduped[deduped.length - 1];
    if (!prev || prev.toLowerCase() !== current.toLowerCase()) {
      deduped.push(current);
    }
  }

  return deduped.join(' ').trim();
}

/**
 * Merges a newly arrived final turn chunk into the accumulated transcript without overlap
 */
export function mergeSpeechTurn(existingTranscript: string, newTurnText: string): string {
  const cleanExisting = existingTranscript.trim();
  const cleanNew = newTurnText.trim();

  if (!cleanExisting) return cleanNew;
  if (!cleanNew) return cleanExisting;

  // If new chunk is already a substring of the tail of existing
  if (cleanExisting.toLowerCase().endsWith(cleanNew.toLowerCase())) {
    return cleanExisting;
  }

  // Check word-level overlap at the boundary
  const existingWords = cleanExisting.split(/\s+/);
  const newWords = cleanNew.split(/\s+/);

  const maxOverlap = Math.min(existingWords.length, newWords.length, 8);
  for (let overlap = maxOverlap; overlap >= 1; overlap--) {
    const tail = existingWords.slice(-overlap).join(' ').toLowerCase();
    const head = newWords.slice(0, overlap).join(' ').toLowerCase();
    if (tail === head) {
      const merged = existingWords.concat(newWords.slice(overlap)).join(' ');
      return deduplicateSpeech(merged);
    }
  }

  const combined = `${cleanExisting} ${cleanNew}`;
  return deduplicateSpeech(combined);
}

