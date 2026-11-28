// parse-resume: Grounded resume parser & skill extractor (Prompt 6.1 Fix)
// Strictly grounded in extracted document text: ungrounded skills/names are rejected.
import { createEdgeFunction } from '../_shared/handler.ts';
import { requireUserAuth } from '../_shared/auth.ts';
import { enforceRateLimit } from '../_shared/rateLimit.ts';
import {
  ParseResumeRequestSchema,
  ParseResumeResponseSchema,
  ParseResumeResponse,
} from '../_shared/contracts/index.ts';
import { createSupabaseAdminClient } from '../_shared/supabaseClient.ts';
import { LlmClient } from '../_shared/llm/llmClient.ts';
import { BadRequestError } from '../_shared/error.ts';
import {
  extractDocumentText,
  groundAgainstText,
  EmptyTextLayerError,
  normalizeForGrounding,
} from './extractText.ts';

export const handleParseResume = async (req: Request): Promise<Response> => {
  const user = await requireUserAuth(req);

  await enforceRateLimit({
    key: `parse-resume:${user.id}`,
    capacity: 10,
    refillRatePerSec: 0.2,
  });

  const body = await req.json();
  const parsed = ParseResumeRequestSchema.safeParse(body);
  if (!parsed.success) {
    throw new BadRequestError(`Invalid resume upload: ${parsed.error.errors.map((e) => e.message).join(', ')}`);
  }

  const { fileName, fileSize, fileContentBase64, storagePath, directText } = parsed.data;

  // File extension validation
  const lowerName = fileName.toLowerCase();
  const isAllowedExt =
    lowerName.endsWith('.pdf') ||
    lowerName.endsWith('.docx') ||
    lowerName.endsWith('.txt') ||
    Boolean(directText);

  if (!isAllowedExt) {
    throw new BadRequestError('Unsupported file type. Please upload a PDF, DOCX, or TXT document.');
  }

  // Max 5MB size limit
  if (fileSize > 5 * 1024 * 1024) {
    throw new BadRequestError('File size exceeds the 5MB maximum limit.');
  }

  // 1. Extract text from document or pasted input
  let extractedData: { text: string; wordCount: number; hash: string };
  try {
    extractedData = extractDocumentText({
      fileName,
      base64Content: fileContentBase64,
      directText,
    });
  } catch (err) {
    if (err instanceof EmptyTextLayerError) {
      return new Response(
        JSON.stringify({
          error: err.message,
          code: err.code,
          canPasteText: true,
        }),
        {
          status: 422,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }
    throw err;
  }

  const { text: extractedText, wordCount, hash: rawTextHash } = extractedData;

  // 2. Strict LLM Extraction
  const prompt = `
Extract candidate technical capabilities from this resume text:
"""
${extractedText.substring(0, 4500)}
"""

Return a strictly formatted JSON object:
- name: Candidate full name if found in text, otherwise "Candidate"
- email: Candidate email if found in text, otherwise null
- skills: array of 4-10 technical skills, frameworks, languages, or architectural patterns EXPLICITLY MENTIONED in the text.
- roles: array of 1-3 job titles mentioned in the text (e.g. "Software Engineer", "Backend Lead").
- projects: array of 2-3 specific initiatives or systems mentioned in the text.
- summary: 2-3 sentence neutral technical background summary.

CRITICAL RULE: DO NOT INVENT ANY SKILL NOT FOUND IN THE TEXT. If Python is not in the text, do NOT include Python.
`;

  const llm = new LlmClient();
  let rawExtracted: {
    name?: string;
    email?: string;
    skills?: string[];
    roles?: string[];
    projects?: string[];
    summary?: string;
  } = {};

  try {
    const { data } = await llm.generateJson(
      ParseResumeResponseSchema,
      prompt,
      {
        functionName: 'parse-resume',
        userId: user.id,
        temperature: 0.1, // Strict deterministic temperature
      }
    );
    rawExtracted = data;
  } catch {
    // Retry once on failure
    const { data } = await llm.generateJson(
      ParseResumeResponseSchema,
      prompt,
      {
        functionName: 'parse-resume',
        userId: user.id,
        temperature: 0.1,
      }
    );
    rawExtracted = data;
  }

  // 3. Strict Substring Grounding Filter:
  // Reject any skill or name not found as a normalized substring of extractedText!
  const extractedSkills = (rawExtracted.skills && rawExtracted.skills.length > 0)
    ? rawExtracted.skills
    : (rawExtracted.keyTechnologies || []);
  const groundedSkills = groundAgainstText(extractedSkills, extractedText);

  const extractedRoles = (rawExtracted.roles && rawExtracted.roles.length > 0)
    ? rawExtracted.roles
    : [];
  const groundedRoles = groundAgainstText(extractedRoles, extractedText);

  // Validate candidate name
  let candidateName = rawExtracted.name || 'Candidate';
  const normName = normalizeForGrounding(candidateName);
  const normDoc = normalizeForGrounding(extractedText);
  if (!normDoc.includes(normName)) {
    // If LLM hallucinated a name not in text, extract first line or fallback
    const firstLine = extractedText.split('\n')[0].trim();
    if (firstLine.length > 2 && firstLine.length < 40 && !firstLine.includes('@')) {
      candidateName = firstLine;
    } else {
      candidateName = 'Candidate';
    }
  }

  const finalResponse: ParseResumeResponse = {
    name: candidateName,
    email: rawExtracted.email || undefined,
    skills: groundedSkills,
    roles: groundedRoles.length > 0 ? groundedRoles : ['Software Engineer'],
    projects: rawExtracted.projects || rawExtracted.notableProjects || [],
    rawTextHash,
    rawWordCount: wordCount,
    // Backward compatibility mappings
    sanitizedSummary:
      rawExtracted.summary ||
      rawExtracted.sanitizedSummary ||
      `Candidate profile extracted from ${fileName} (${groundedSkills.slice(0, 4).join(', ')}).`,
    keyTechnologies: groundedSkills,
    notableProjects: rawExtracted.projects || rawExtracted.notableProjects || [],
    suggestedFocusAreas: groundedSkills.slice(0, 3),
    isDemo: false,
  };

  // 4. Persist to database (resumes table)
  try {
    const admin = createSupabaseAdminClient();
    await admin.from('resumes').insert({
      id: crypto.randomUUID(),
      user_id: user.id,
      file_name: fileName,
      file_path: storagePath || `${user.id}/${fileName}`,
      file_size: fileSize,
      parsed_summary: finalResponse.sanitizedSummary,
      technologies: finalResponse.skills,
    });
  } catch {
    // Continue
  }

  return new Response(JSON.stringify(finalResponse), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};

export default createEdgeFunction(handleParseResume);
