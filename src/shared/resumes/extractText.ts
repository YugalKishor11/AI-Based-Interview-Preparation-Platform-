// Server- and client-side text extractor for PDF, DOCX, and TXT documents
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

  if (directText && directText.trim().length > 0) {
    const words = directText.trim().split(/\s+/).filter(Boolean);
    return {
      text: directText.trim(),
      wordCount: words.length,
      hash: `h_${directText.length}_${words.length}`,
    };
  }

  if (!base64Content) {
    throw new Error('No document content provided.');
  }

  let binaryString: string;
  try {
    if (typeof atob === 'function') {
      binaryString = atob(base64Content);
    } else {
      binaryString = Buffer.from(base64Content, 'base64').toString('latin1');
    }
  } catch {
    throw new Error('Failed to decode document base64 content.');
  }

  const lowerName = fileName.toLowerCase();
  let extracted = '';

  if (lowerName.endsWith('.pdf')) {
    extracted = extractTextFromPdf(binaryString);
  } else if (lowerName.endsWith('.docx')) {
    extracted = extractTextFromDocx(binaryString);
  } else if (lowerName.endsWith('.txt')) {
    extracted = binaryString;
  } else {
    extracted = binaryString;
  }

  const clean = extracted.replace(/\0/g, '').trim();
  const words = clean.split(/\s+/).filter(Boolean);

  // If text yield is less than 15 words for a non-trivial file, treat as scanned PDF
  if (words.length < 15) {
    throw new EmptyTextLayerError(
      'Scanned PDF or unreadable text layer. Please paste your resume text directly.'
    );
  }

  return {
    text: clean,
    wordCount: words.length,
    hash: `h_${clean.length}_${words.length}`,
  };
}

/**
 * Grounds candidate skills or names against extracted text:
 * Only returns items where a normalized substring appears in the normalized document text.
 */
export function groundAgainstText(items: string[], docText: string): string[] {
  if (!items || items.length === 0 || !docText) return [];
  const normDoc = normalizeForGrounding(docText);

  return items.filter((item) => {
    const normItem = normalizeForGrounding(item);
    if (normItem.length === 0) return false;
    return normDoc.includes(normItem);
  });
}
