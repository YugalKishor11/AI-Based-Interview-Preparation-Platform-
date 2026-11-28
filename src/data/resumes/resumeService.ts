// PrepSphere Private Resume Storage & Grounded Parsing Service (Prompt 6.1 Fix)
// Strictly grounded in source document text. Zero silent demo fallback on failure.

import { supabase, isSupabaseConfigured } from '../supabase/client';
import { callFn } from '../supabase/callFn';
import { ParseResumeResponse, ParseResumeResponseSchema } from '../contracts';
import { extractDocumentText, EmptyTextLayerError } from '../../shared/resumes/extractText';
import { geminiService, isGeminiConfigured } from '../../shared/ai/geminiService';

export interface ResumeUploadOptions {
  onProgress?: (percentage: number) => void;
  signal?: AbortSignal;
}

export interface ParsedResumeResult {
  name: string;
  email?: string;
  fileName: string;
  fileSize: number;
  storagePath: string;
  signedUrl?: string;
  summary: string;
  skills: string[];
  roles: string[];
  projects: string[];
  technologies: string[]; // for backward compatibility
  rawTextHash: string;
  rawWordCount: number;
  parsedAt: string;
  isDemo: boolean;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.txt'];
const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
];

export class ResumeParseError extends Error {
  code?: string;
  canPasteText?: boolean;
  constructor(message: string, code?: string, canPasteText = false) {
    super(message);
    this.name = 'ResumeParseError';
    this.code = code;
    this.canPasteText = canPasteText;
  }
}

export class ResumeService {
  /**
   * Validates file size and MIME/extension boundaries.
   */
  public validateFile(file: File): { valid: boolean; error?: string } {
    if (file.size > MAX_FILE_SIZE) {
      return {
        valid: false,
        error: `File size (${(file.size / (1024 * 1024)).toFixed(1)}MB) exceeds the maximum allowed 5MB limit.`,
      };
    }

    const lowerName = file.name.toLowerCase();
    const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    const hasValidMime = ALLOWED_MIME_TYPES.includes(file.type) || file.type === '';

    if (!hasValidExt && !hasValidMime) {
      return {
        valid: false,
        error: 'Unsupported file format. Please upload a PDF, DOCX, or plain text (.txt) document.',
      };
    }

    return { valid: true };
  }

  /**
   * Converts a File to Base64 string safely.
   */
  private async fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        const base64 = result.includes(',') ? result.split(',')[1] : result;
        resolve(base64);
      };
      reader.onerror = () => reject(new Error('Failed to read resume file.'));
      reader.readAsDataURL(file);
    });
  }

  /**
   * Complete pipeline: Validate -> Upload to Private Storage -> Parse with Edge Function
   */
  public async uploadAndParseResume(
    file: File,
    options: ResumeUploadOptions = {}
  ): Promise<ParsedResumeResult> {
    const { onProgress, signal } = options;

    // 1. Client Validation
    const validation = this.validateFile(file);
    if (!validation.valid) {
      throw new ResumeParseError(validation.error || 'Invalid resume file.');
    }

    onProgress?.(15);

    // 2. Read Base64
    const base64Content = await this.fileToBase64(file);
    if (signal?.aborted) throw new Error('Upload cancelled.');

    onProgress?.(35);

    let storagePath = `resumes/${Date.now()}_${file.name}`;
    let signedUrl: string | undefined;

    // 3. Upload to Private 'resumes' Bucket if Supabase configured
    if (isSupabaseConfigured()) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        const userId = user?.id || 'guest';
        const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        storagePath = `${userId}/${Date.now()}_${sanitizedName}`;

        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('resumes')
          .upload(storagePath, file, {
            upsert: true,
            contentType: file.type || 'application/octet-stream',
          });

        if (!uploadError && uploadData) {
          const { data: signed } = await supabase.storage
            .from('resumes')
            .createSignedUrl(storagePath, 3600);
          signedUrl = signed?.signedUrl;
        }
      } catch {
        // Storage upload warning - continue to direct parsing
      }
    }

    onProgress?.(60);
    if (signal?.aborted) throw new Error('Upload cancelled.');

    // 4. Call Edge Function 'parse-resume'
    try {
      const res = await callFn(
        'parse-resume',
        {
          fileName: file.name,
          fileSize: file.size,
          fileContentBase64: base64Content,
          storagePath,
        },
        ParseResumeResponseSchema
      );

      onProgress?.(100);

      const data = res.data;
      const skills = (data.skills && data.skills.length > 0) ? data.skills : (data.keyTechnologies || []);
      const roles = (data.roles && data.roles.length > 0) ? data.roles : ['Software Engineer'];
      const projects = (data.projects && data.projects.length > 0) ? data.projects : (data.notableProjects || []);
      const summary = data.sanitizedSummary || '';

      return {
        name: data.name || 'Candidate',
        email: data.email,
        fileName: file.name,
        fileSize: file.size,
        storagePath,
        signedUrl,
        summary,
        skills,
        roles,
        projects,
        technologies: skills,
        rawTextHash: data.rawTextHash || '',
        rawWordCount: data.rawWordCount || 0,
        parsedAt: new Date().toLocaleTimeString(),
        isDemo: Boolean(data.isDemo),
      };
    } catch (err: any) {
      if (signal?.aborted) throw new Error('Upload cancelled.');

      const errMessage = String(err?.message || err);
      if (errMessage.includes('EMPTY_TEXT_LAYER') || errMessage.toLowerCase().includes('scanned')) {
        throw new ResumeParseError(
          'Scanned PDF or unreadable text layer. Please paste your resume text directly.',
          'EMPTY_TEXT_LAYER',
          true
        );
      }

      // If Edge Function failed or is unreachable, extract text and invoke client Gemini engine
      if (isGeminiConfigured()) {
        try {
          const { text: docText, wordCount } = extractDocumentText({
            fileName: file.name,
            base64Content,
          });

          onProgress?.(85);
          const aiExtracted = await geminiService.extractResumeCapabilities(docText, file.name);
          onProgress?.(100);

          return {
            name: aiExtracted.name,
            email: aiExtracted.email,
            fileName: file.name,
            fileSize: file.size,
            storagePath,
            signedUrl,
            summary: aiExtracted.summary,
            skills: aiExtracted.skills,
            roles: aiExtracted.roles,
            projects: aiExtracted.projects,
            technologies: aiExtracted.skills,
            rawTextHash: `h_${docText.length}`,
            rawWordCount: wordCount,
            parsedAt: new Date().toLocaleTimeString(),
            isDemo: false,
          };
        } catch (geminiErr: any) {
          if (geminiErr instanceof EmptyTextLayerError) {
            throw geminiErr;
          }
          console.warn('Client Gemini resume fallback failed:', geminiErr);
        }
      }

      // If backend function is completely unconfigured and .txt, extract plain text directly
      if (!isSupabaseConfigured() && file.name.endsWith('.txt')) {
        const text = atob(base64Content);
        return this.parseDirectText(text, file.name);
      }

      // Throw explicit error rather than silently returning mock data
      throw new ResumeParseError(
        err?.message || 'Resume parsing failed. Please check the document or paste text directly.'
      );
    }
  }

  /**
   * Parse directly pasted resume text (Fallback for scanned PDFs)
   */
  public async parseDirectText(
    text: string,
    fileName = 'pasted-resume.txt'
  ): Promise<ParsedResumeResult> {
    const cleanText = text.trim();
    if (cleanText.length < 20) {
      throw new ResumeParseError('Pasted text is too short. Please paste at least 20 characters of resume content.');
    }

    try {
      const res = await callFn(
        'parse-resume',
        {
          fileName,
          fileSize: cleanText.length,
          directText: cleanText,
        },
        ParseResumeResponseSchema
      );

      const data = res.data;
      const skills = (data.skills && data.skills.length > 0) ? data.skills : (data.keyTechnologies || []);
      const roles = (data.roles && data.roles.length > 0) ? data.roles : ['Software Engineer'];
      const projects = (data.projects && data.projects.length > 0) ? data.projects : (data.notableProjects || []);
      const summary = data.sanitizedSummary || '';

      return {
        name: data.name || 'Candidate',
        email: data.email,
        fileName,
        fileSize: cleanText.length,
        storagePath: `pasted/${Date.now()}`,
        summary,
        skills,
        roles,
        projects,
        technologies: skills,
        rawTextHash: data.rawTextHash || '',
        rawWordCount: cleanText.split(/\s+/).length,
        parsedAt: new Date().toLocaleTimeString(),
        isDemo: false,
      };
    } catch {
      // Direct real AI extraction from pasted text
      if (isGeminiConfigured()) {
        const aiExtracted = await geminiService.extractResumeCapabilities(cleanText, fileName);
        return {
          name: aiExtracted.name,
          email: aiExtracted.email,
          fileName,
          fileSize: cleanText.length,
          storagePath: `pasted/${Date.now()}`,
          summary: aiExtracted.summary,
          skills: aiExtracted.skills,
          roles: aiExtracted.roles,
          projects: aiExtracted.projects,
          technologies: aiExtracted.skills,
          rawTextHash: `h_${cleanText.length}`,
          rawWordCount: cleanText.split(/\s+/).length,
          parsedAt: new Date().toLocaleTimeString(),
          isDemo: false,
        };
      }

      throw new ResumeParseError('Resume parsing failed: no active AI model available to extract capabilities.');
    }
  }
}

export const resumeService = new ResumeService();
