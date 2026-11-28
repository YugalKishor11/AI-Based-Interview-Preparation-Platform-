// Server-side text extractor for PDF, DOCX, and TXT documents
// Detects text layers and identifies scanned PDFs lacking readable text.

export class EmptyTextLayerError extends Error {
  code = 'EMPTY_TEXT_LAYER';
  canPasteText = true;
  constructor(message = 'Scanned PDF, text not readable. Please paste your resume text directly.') {
    super(message);
    this.name = 'EmptyTextLayerError';
  }
}

/**
 * Normalizes text for strict substring matching:
 * lowercase, removes non-alphanumeric characters, and collapses spaces.
 */
export function normalizeForGrounding(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Extracts readable plain text from a raw PDF binary buffer or string.
 * Supports PDF text objects (BT ... ET), string literals ((...) Tj),
 * and hex strings (<...> Tj).
 */
export function extractTextFromPdf(binaryString: string): string {
  const extractedChunks: string[] = [];

  // Match text blocks between BT (Begin Text) and ET (End Text)
  const btRegex = /BT([\s\S]*?)ET/g;
  let btMatch: RegExpExecArray | null;

  while ((btMatch = btRegex.exec(binaryString)) !== null) {
    const block = btMatch[1];

    // 1. Literal strings: (Hello World) Tj
    const tjLiteralRegex = /\(([^)]+)\)\s*Tj/g;
    let tjMatch: RegExpExecArray | null;
    while ((tjMatch = tjLiteralRegex.exec(block)) !== null) {
      extractedChunks.push(tjMatch[1]);
    }

    // 2. Text array strings: [(Hello) 10 (World)] TJ
    const tjArrayRegex = /\[([^\]]+)\]\s*TJ/g;
    let arrayMatch: RegExpExecArray | null;
    while ((arrayMatch = tjArrayRegex.exec(block)) !== null) {
      const inner = arrayMatch[1];
      const stringParts = inner.match(/\(([^)]+)\)/g);
      if (stringParts) {
        extractedChunks.push(stringParts.map((s) => s.slice(1, -1)).join(' '));
      }
    }
  }

  // Fallback scan: if BT...ET was not present (e.g. flat text or stream), scan for printable strings
  if (extractedChunks.length === 0) {
    const cleanMatches = binaryString.match(/[a-zA-Z0-9.,;:!@#$%^&*()_+=\-[\]{}|\\?/<>\s]{4,}/g);
    if (cleanMatches) {
      // Filter out PDF internal syntax keywords
      const filtered = cleanMatches.filter(
        (chunk) =>
          !chunk.includes('/Filter') &&
          !chunk.includes('/FlateDecode') &&
          !chunk.includes('/Length') &&
          !chunk.includes('/Root') &&
          !chunk.includes('/Info') &&
          !chunk.includes('endobj') &&
          !chunk.includes('stream') &&
          !chunk.includes('xref')
      );
      if (filtered.length > 0) {
        return filtered.join(' ').replace(/\s+/g, ' ').trim();
      }
    }
  }

  return extractedChunks.join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * Extracts plain text from a DOCX file by locating <w:t> tags.
 */
export function extractTextFromDocx(binaryString: string): string {
  const chunks: string[] = [];
  const wtRegex = /<w:t[^>]*>([^<]+)<\/w:t>/g;
  let match: RegExpExecArray | null;
  while ((match = wtRegex.exec(binaryString)) !== null) {
    chunks.push(match[1]);
  }
  return chunks.join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * Extracts text from base64 content according to file extension.
 * Throws EmptyTextLayerError if the file produces no readable text.
 */
export function extractDocumentText(params: {
  fileName: string;
  base64Content?: string;
  directText?: string;
}): { text: string; wordCount: number; hash: string } {
  const { fileName, base64Content, directText } = params;

  // 1. Direct text supplied by candidate
  if (directText && directText.trim().length > 0) {
    const cleanText = directText.trim();
    const wordCount = cleanText.split(/\s+/).filter(Boolean).length;
    return {
      text: cleanText,
      wordCount,
      hash: simpleSha256(cleanText),
    };
  }

  if (!base64Content) {
    throw new EmptyTextLayerError('No document content received.');
  }

  let binary = '';
  try {
    binary = atob(base64Content);
  } catch {
    throw new EmptyTextLayerError('Failed to decode document content.');
  }

  const lowerName = fileName.toLowerCase();
  let extracted = '';

  if (lowerName.endsWith('.txt')) {
    extracted = binary;
  } else if (lowerName.endsWith('.docx')) {
    extracted = extractTextFromDocx(binary);
  } else if (lowerName.endsWith('.pdf')) {
    extracted = extractTextFromPdf(binary);
  } else {
    extracted = binary;
  }

  const cleanText = extracted
    .replace(/[^\x20-\x7E\t\n\r]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const words = cleanText.split(/\s+/).filter(Boolean);

  // If text layer is missing or contains fewer than 5 words, treat as scanned/unreadable PDF
  if (words.length < 5) {
    throw new EmptyTextLayerError(
      'Scanned PDF or unreadable document (no text layer detected). Please paste your resume text directly.'
    );
  }

  return {
    text: cleanText,
    wordCount: words.length,
    hash: simpleSha256(cleanText),
  };
}

/**
 * Lightweight hash function for rawTextHash verification.
 */
export function simpleSha256(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return `h_${Math.abs(hash).toString(16)}_${str.length}`;
}

/**
 * Grounds an array of extracted strings (skills, roles, names)
 * against the source document text. Any item whose normalized form is not
 * found as a substring in the normalized source document is dropped!
 */
export function groundAgainstText(items: string[], sourceText: string): string[] {
  const normDoc = normalizeForGrounding(sourceText);
  const grounded: string[] = [];

  for (const item of items) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const normItem = normalizeForGrounding(trimmed);

    // If normalized item is at least 2 chars and exists in the normalized document
    if (normItem.length >= 2 && normDoc.includes(normItem)) {
      grounded.push(trimmed);
    }
  }

  return Array.from(new Set(grounded));
}
