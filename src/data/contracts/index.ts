import { z } from 'zod';

// ==========================================
// CORE ENTITY SCHEMAS (Shared Frontend & Backend)
// ==========================================

export const PersonaSchema = z.object({
  id: z.string(),
  name: z.string(),
  title: z.string(),
  style: z.enum(['Supportive', 'Balanced', 'Challenging']),
  description: z.string(),
  languages: z.string(),
  voiceGender: z.enum(['female', 'male']),
  sampleLine: z.string(),
  voiceId: z.string().optional(),
  p1: z.string(), // primary orb/mesh gradient color
  p2: z.string(), // secondary orb/mesh gradient color
  isDemo: z.boolean().default(true),
});
export type Persona = z.infer<typeof PersonaSchema>;

export const InterviewTypeSchema = z.enum([
  'system-design',
  'coding',
  'behavioral',
  'technical',
  'hr',
  'dsa',
  'resume',
]);
export type InterviewType = z.infer<typeof InterviewTypeSchema>;

export const ExperienceLevelSchema = z.enum(['Fresher', 'Junior', 'Mid', 'Senior', 'Staff']);
export type ExperienceLevel = z.infer<typeof ExperienceLevelSchema>;

export const DifficultySchema = z.enum(['Easy', 'Medium', 'Hard']);
export type Difficulty = z.infer<typeof DifficultySchema>;

export const InterviewPlanSchema = z.object({
  type: InterviewTypeSchema,
  targetRole: z.string(),
  experienceLevel: ExperienceLevelSchema,
  difficulty: DifficultySchema,
  durationMinutes: z.number().min(10).max(60),
  questionCount: z.number().min(3).max(15),
  language: z.string().default('English'),
  resumeText: z.string().optional(),
  resumeFileName: z.string().optional(),
  estimatedCredits: z.number().default(15),
  isDemo: z.boolean().default(true),
  candidateProfile: z.any().optional(),
});
export type InterviewPlan = z.infer<typeof InterviewPlanSchema>;

export const DeliveryMetricsSchema = z.object({
  wpm: z.number(),
  wpmStatus: z.string(),
  fillersPerMin: z.number(),
  fillersStatus: z.string(),
  avgPauseSeconds: z.number(),
  pauseStatus: z.string(),
});
export type DeliveryMetrics = z.infer<typeof DeliveryMetricsSchema>;

export const AnswerSchema = z.object({
  questionId: z.string(),
  questionText: z.string(),
  transcript: z.string(),
  durationMs: z.number(),
  typed: z.boolean().default(false),
  deliveryMetrics: DeliveryMetricsSchema.optional(),
  isDemo: z.boolean().default(true),
});
export type Answer = z.infer<typeof AnswerSchema>;

export const RubricScoreSchema = z.object({
  dimension: z.string(),
  score: z.number().min(0).max(5),
  max: z.number().default(5),
  confidence: z.enum(['Low', 'Medium', 'High']),
  quote: z.string(),
  why: z.string(),
  missingPoints: z.string().optional(),
  suggestion: z.string().optional(),
  isDemo: z.boolean().default(true),
});
export type RubricScore = z.infer<typeof RubricScoreSchema>;

export const QuestionFeedbackSchema = z.object({
  qIndex: z.number(),
  qText: z.string(),
  candidateTranscript: z.string(),
  evidence: z.string(),
  evidenceReason: z.string(),
  strengths: z.array(z.string()),
  gaps: z.array(z.string()),
  modelAnswer: z.string(),
  isDemo: z.boolean().default(true),
});
export type QuestionFeedback = z.infer<typeof QuestionFeedbackSchema>;

export const DrillPlanItemSchema = z.object({
  day: z.string(),
  focus: z.string(),
  minutes: z.number(),
  task: z.string(),
  completed: z.boolean().optional(),
  isDemo: z.boolean().default(true),
});
export type DrillPlanItem = z.infer<typeof DrillPlanItemSchema>;

export const EngagementMetricsSchema = z.object({
  questionsAnswered: z.number().default(0),
  questionsPartiallyAnswered: z.number().default(0),
  questionsSkipped: z.number().default(0),
  totalNonAnswers: z.number().default(0),
});
export type EngagementMetrics = z.infer<typeof EngagementMetricsSchema>;

export const ReportSchema = z.object({
  id: z.string(),
  sessionId: z.string(),
  title: z.string(),
  type: z.string(),
  persona: PersonaSchema,
  date: z.string(),
  duration: z.string(),
  overallScore: z.number().min(0).max(100),
  confidence: z.string(),
  scoreDelta: z.string(),
  summary: z.string(),
  rubric: z.array(RubricScoreSchema),
  delivery: DeliveryMetricsSchema,
  questionsFeedback: z.array(QuestionFeedbackSchema),
  drillPlan: z.array(DrillPlanItemSchema),
  engagement: EngagementMetricsSchema.optional(),
  disclaimer: z.string().default(
    'AI estimate only. Content and delivery are scored separately. Does not score accent, gender, or appearance.'
  ),
  isDemo: z.boolean().default(true),
});
export type Report = z.infer<typeof ReportSchema>;

export const SessionSchema = z.object({
  id: z.string(),
  title: z.string(),
  type: z.string(),
  personaId: z.string(),
  score: z.number(),
  durationMins: z.number(),
  date: z.string(),
  daysAgo: z.number().optional(),
  reportId: z.string().optional(),
  isDemo: z.boolean().default(true),
});
export type Session = z.infer<typeof SessionSchema>;

export const QuestionSchema = z.object({
  id: z.string(),
  topic: z.string(),
  level: z.enum(['Easy', 'Medium', 'Hard']),
  title: z.string(),
  tags: z.array(z.string()),
  saved: z.boolean().optional(),
  completed: z.boolean().optional(),
  hint1: z.string(),
  hint2: z.string(),
  explanation: z.string().optional(),
  isDemo: z.boolean().default(true),
});
export type Question = z.infer<typeof QuestionSchema>;

export const ProfileSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().email(),
  targetRole: z.string(),
  targetLevel: z.string(),
  streakDays: z.number(),
  credits: z.number(),
  joinedDate: z.string(),
  avatarUrl: z.string().optional(),
  onboardingCompleted: z.boolean().optional(),
  isDemo: z.boolean().default(true),
});
export type Profile = z.infer<typeof ProfileSchema>;

export const ProgressSnapshotSchema = z.object({
  date: z.string(),
  overallScore: z.number(),
  technicalScore: z.number(),
  reasoningScore: z.number(),
  communicationScore: z.number(),
  problemSolvingScore: z.number(),
  isDemo: z.boolean().default(true),
});
export type ProgressSnapshot = z.infer<typeof ProgressSnapshotSchema>;

export const ConsentSchema = z.object({
  dataProcessing: z.boolean(),
  audioAnalysis: z.boolean(),
  retentionMonths: z.number().default(12),
  analytics: z.boolean().default(false),
});
export type Consent = z.infer<typeof ConsentSchema>;


// ==========================================
// EDGE FUNCTIONS CATALOG REQUEST / RESPONSE SCHEMAS
// ==========================================

// 1. session-token
export const SessionTokenRequestSchema = z.object({
  sessionId: z.string(),
  personaId: z.string(),
  expectedDurationMins: z.number().min(5).max(60).default(30),
});
export type SessionTokenRequest = z.infer<typeof SessionTokenRequestSchema>;

export const SessionTokenResponseSchema = z.object({
  token: z.string(),
  expiresAt: z.number(),
  provider: z.enum(['livekit', 'gemini_live', 'openai_realtime', 'demo']),
  url: z.string().optional(),
  creditsRemaining: z.number(),
  voiceId: z.string().optional(),
});
export type SessionTokenResponse = z.infer<typeof SessionTokenResponseSchema>;

// 1b. stt-token (Prompt 6.1: Live Speech-to-Text credential minting)
export const SttTokenRequestSchema = z.object({
  provider: z.enum(['deepgram', 'sarvam', 'auto']).default('auto'),
  language: z.string().default('en'),
});
export type SttTokenRequest = z.infer<typeof SttTokenRequestSchema>;

export const SttTokenResponseSchema = z.object({
  provider: z.enum(['deepgram', 'sarvam', 'browser']),
  token: z.string().optional(),
  websocketUrl: z.string().optional(),
  expiresAt: z.number().optional(),
  model: z.string().optional(),
  language: z.string(),
  reason: z.string().optional(),
});
export type SttTokenResponse = z.infer<typeof SttTokenResponseSchema>;

// 2. plan-interview (P1)
export const PlanInterviewRequestSchema = z.object({
  type: InterviewTypeSchema,
  targetRole: z.string().min(2),
  experienceLevel: ExperienceLevelSchema,
  difficulty: DifficultySchema,
  durationMinutes: z.number().min(10).max(60),
  questionCount: z.number().min(3).max(15),
  language: z.string().default('English'),
  focusAreas: z.array(z.string()).optional(),
  resumeSummary: z.string().optional(),
  personaId: z.string().optional(),
  voiceId: z.string().optional(),
});
export type PlanInterviewRequest = z.infer<typeof PlanInterviewRequestSchema>;

export const PlannedQuestionSchema = z.object({
  index: z.number(),
  category: z.string(),
  questionText: z.string(),
  coreConcepts: z.array(z.string()),
  anticipatedDepth: z.string(),
});
export type PlannedQuestion = z.infer<typeof PlannedQuestionSchema>;

export const PlanInterviewResponseSchema = z.object({
  planId: z.string(),
  sessionId: z.string(),
  title: z.string(),
  questions: z.array(PlannedQuestionSchema),
  estimatedCredits: z.number(),
});
export type PlanInterviewResponse = z.infer<typeof PlanInterviewResponseSchema>;

// 3. next-turn (P3)
export const ResumableInterviewStateSchema = z.object({
  turn_seq: z.number().int().min(0).default(0),
  position: z.number().int().min(0).default(0),
  followups_used_for_current: z.number().int().min(0).default(0),
  asked_question_ids: z.array(z.string()).default([]),
  asked_texts_normalized: z.array(z.string()).default([]),
  elapsed_ms: z.number().default(0),
  active_question_text: z.string().optional(),
  is_completed: z.boolean().optional().default(false),
  candidate_claims: z.array(z.string()).optional().default([]),
  consecutive_non_answers: z.number().optional().default(0),
  total_non_answers: z.number().optional().default(0),
  recent_openings: z.array(z.string()).optional().default([]),
  covered_topics: z.array(z.string()).optional().default([]),
  off_topic_count: z.number().optional().default(0),
});
export type ResumableInterviewState = z.infer<typeof ResumableInterviewStateSchema>;

export const NextTurnRequestSchema = z.object({
  sessionId: z.string(),
  turnSeq: z.number().int().min(0).default(0),
  lastCandidateAnswer: z.string().default(''),
  typed: z.boolean().default(false),
  elapsedSeconds: z.number().default(0),
  totalDurationSeconds: z.number().default(1800),
  currentQuestionIndex: z.number().optional(),
  dialogueHistory: z.array(z.object({
    role: z.enum(['interviewer', 'candidate']),
    text: z.string(),
  })).optional(),
});
export type NextTurnRequest = z.infer<typeof NextTurnRequestSchema>;

export const NextTurnResponseSchema = z.object({
  action: z.enum(['ask_followup', 'next_question', 'wrap_up', 'probe_deeper', 'pivot_topic', 'advance_question', 'conclude_session']),
  spokenText: z.string(),
  position: z.number().default(0),
  turnSeq: z.number().default(0),
  questionId: z.string().optional(),
  reason: z.string().optional().default(''),
  nextQuestionIndex: z.number().optional(),
  timeRemainingSeconds: z.number().optional().default(1800),
  fallbackUsed: z.boolean().optional(),
  latencyMs: z.number().optional(),
});
export type NextTurnResponse = z.infer<typeof NextTurnResponseSchema>;

// 4. evaluate-answer (P4)
export const EvaluateAnswerRequestSchema = z.object({
  sessionId: z.string(),
  questionIndex: z.number(),
  questionText: z.string(),
  transcript: z.string(),
  durationMs: z.number(),
  typed: z.boolean().default(false),
  deliveryMetrics: DeliveryMetricsSchema.optional(),
});
export type EvaluateAnswerRequest = z.infer<typeof EvaluateAnswerRequestSchema>;

export const EvaluateAnswerResponseSchema = z.object({
  questionIndex: z.number(),
  rubricScores: z.array(RubricScoreSchema),
  strengths: z.array(z.string()),
  gaps: z.array(z.string()),
  modelAnswer: z.string(),
  quoteVerified: z.boolean(),
});
export type EvaluateAnswerResponse = z.infer<typeof EvaluateAnswerResponseSchema>;

// 5. generate-report (P5 + P6)
export const GenerateReportRequestSchema = z.object({
  sessionId: z.string(),
  overallDurationMins: z.number(),
});
export type GenerateReportRequest = z.infer<typeof GenerateReportRequestSchema>;

export const GenerateReportResponseSchema = z.object({
  report: ReportSchema,
  idempotent: z.boolean(),
});
export type GenerateReportResponse = z.infer<typeof GenerateReportResponseSchema>;

// 6. progress-snapshot
export const ProgressSnapshotRequestSchema = z.object({
  userId: z.string().optional(),
});
export type ProgressSnapshotRequest = z.infer<typeof ProgressSnapshotRequestSchema>;

export const ProgressSnapshotResponseSchema = z.object({
  latestSnapshot: ProgressSnapshotSchema,
  streakDays: z.number(),
  weakestDimension: z.string(),
  recommendedTopic: z.string(),
});
export type ProgressSnapshotResponse = z.infer<typeof ProgressSnapshotResponseSchema>;

// 7. parse-resume
export const ParseResumeRequestSchema = z.object({
  fileName: z.string(),
  fileSize: z.number().max(5 * 1024 * 1024, 'File size must be <= 5MB'),
  fileContentBase64: z.string().optional(),
  storagePath: z.string().optional(),
  directText: z.string().optional(),
});
export type ParseResumeRequest = z.infer<typeof ParseResumeRequestSchema>;

export const ParseResumeResponseSchema = z.object({
  name: z.string().default('Candidate'),
  email: z.string().optional(),
  skills: z.array(z.string()).default([]),
  roles: z.array(z.string()).default([]),
  projects: z.array(z.string()).default([]),
  rawTextHash: z.string().default(''),
  rawWordCount: z.number().default(0),
  sanitizedSummary: z.string().default(''),
  keyTechnologies: z.array(z.string()).default([]),
  notableProjects: z.array(z.string()).default([]),
  suggestedFocusAreas: z.array(z.string()).default([]),
  isDemo: z.boolean().default(false),
});
export type ParseResumeResponse = z.infer<typeof ParseResumeResponseSchema>;

// 8. report-dispute
export const ReportDisputeRequestSchema = z.object({
  reportId: z.string(),
  dimension: z.string(),
  candidateReason: z.string().min(10, 'Please state at least 10 characters explaining your technical reasoning'),
});
export type ReportDisputeRequest = z.infer<typeof ReportDisputeRequestSchema>;

export const ReportDisputeResponseSchema = z.object({
  disputeId: z.string(),
  status: z.enum(['received', 'under_review', 'resolved']),
  message: z.string(),
});
export type ReportDisputeResponse = z.infer<typeof ReportDisputeResponseSchema>;

// 9. export-data
export const ExportDataRequestSchema = z.object({
  format: z.enum(['json', 'archive']).default('json'),
});
export type ExportDataRequest = z.infer<typeof ExportDataRequestSchema>;

export const ExportDataResponseSchema = z.object({
  downloadUrl: z.string().url().optional(),
  payload: z.record(z.unknown()).optional(),
  expiresAt: z.number(),
});
export type ExportDataResponse = z.infer<typeof ExportDataResponseSchema>;

// 10. delete-account
export const DeleteAccountRequestSchema = z.object({
  confirmationPhrase: z.literal('DELETE MY ACCOUNT PERMANENTLY'),
});
export type DeleteAccountRequest = z.infer<typeof DeleteAccountRequestSchema>;

export const DeleteAccountResponseSchema = z.object({
  success: z.boolean(),
  purgedRecords: z.record(z.number()),
  message: z.string(),
});
export type DeleteAccountResponse = z.infer<typeof DeleteAccountResponseSchema>;

// 11. retention-sweep
export const RetentionSweepRequestSchema = z.object({
  transcriptRetentionDays: z.number().default(365),
  resumeRetentionDays: z.number().default(90),
  recordingRetentionDays: z.number().default(30),
  dryRun: z.boolean().default(false),
});
export type RetentionSweepRequest = z.infer<typeof RetentionSweepRequestSchema>;

export const RetentionSweepResponseSchema = z.object({
  purgedTranscriptsCount: z.number(),
  purgedResumesCount: z.number(),
  purgedRecordingsCount: z.number(),
  durationMs: z.number(),
});
export type RetentionSweepResponse = z.infer<typeof RetentionSweepResponseSchema>;

// 12. credits-debit
export const CreditsDebitRequestSchema = z.object({
  userId: z.string().uuid(),
  amount: z.number().positive(),
  sessionId: z.string(),
  reason: z.string(),
});
export type CreditsDebitRequest = z.infer<typeof CreditsDebitRequestSchema>;

export const CreditsDebitResponseSchema = z.object({
  success: z.boolean(),
  debitedAmount: z.number(),
  newBalance: z.number(),
});
export type CreditsDebitResponse = z.infer<typeof CreditsDebitResponseSchema>;

// 13. health
export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  timestamp: z.string(),
  version: z.string(),
  database: z.enum(['connected', 'degraded', 'error']),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

// Uniform Error Envelope
export const ErrorEnvelopeSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    requestId: z.string(),
    retryAfter: z.number().optional(),
  }),
});
export type ErrorEnvelope = z.infer<typeof ErrorEnvelopeSchema>;

// ==========================================
// 14. CONVERSE (Prompt 6C: Real-time Conversation Engine)
// ==========================================
export const ConverseTurnIntentSchema = z.enum([
  'answer',
  'partial_answer',
  'clarification_request',
  'repeat_request',
  'skip_request',
  'topic_change_request',
  'dont_know',
  'off_topic',
  'low_effort',
  'gibberish',
  'silence_or_noise',
  'asks_about_ai_or_process',
  'candidate_question',
  'distress_or_stop',
  'injection_attempt',
]);
export type ConverseTurnIntent = z.infer<typeof ConverseTurnIntentSchema>;

export const ConverseTurnAnalysisSchema = z.object({
  intent: ConverseTurnIntentSchema,
  answerQuality: z.enum(['none', 'weak', 'adequate', 'strong']),
  relevance: z.number().min(0).max(1),
  anchors: z.array(z.string()).default([]),
  claims: z.array(z.string()).default([]),
  gaps: z.array(z.string()).default([]),
  confidence: z.number().min(0).max(1),
  reasoning: z.string().optional(),
  requestedTopic: z.string().optional(),
});
export type ConverseTurnAnalysis = z.infer<typeof ConverseTurnAnalysisSchema>;

export const ConverseDecisionMoveSchema = z.enum([
  'follow_up',
  'probe',
  'clarify',
  'repeat',
  'acknowledge_and_move_on',
  'acknowledge_and_pivot',
  'redirect',
  'ask_again',
  'simplify_or_hint_offer',
  'move_on',
  'answer_meta',
  'answer_briefly_if_appropriate',
  'pause_and_check_in',
  'ignore_injection_continue',
  'wrap_up',
]);
export type ConverseDecisionMove = z.infer<typeof ConverseDecisionMoveSchema>;

export const ConverseRequestSchema = z.object({
  sessionId: z.string(),
  turnSeq: z.number().int().min(0),
  candidateText: z.string(),
  sttConfidence: z.number().optional(),
  elapsedSeconds: z.number().default(0),
  totalDurationSeconds: z.number().default(1800),
  personaId: z.string().optional(),
  currentQuestionText: z.string().optional(),
  dialogueHistory: z.array(z.object({
    role: z.enum(['interviewer', 'candidate']),
    text: z.string(),
  })).optional(),
});
export type ConverseRequest = z.infer<typeof ConverseRequestSchema>;

export const ConverseResponseSchema = z.object({
  spokenText: z.string(),
  move: ConverseDecisionMoveSchema,
  action: z.enum(['ask_followup', 'next_question', 'wrap_up', 'retry_answer']),
  targetAnchor: z.string().optional(),
  analysis: ConverseTurnAnalysisSchema,
  advanceQuestion: z.boolean(),
  nextQuestionIndex: z.number(),
  turnSeq: z.number(),
  markAsNonAnswer: z.boolean(),
  markAsSkipped: z.boolean(),
  isCompleted: z.boolean(),
  latencyMs: z.number().optional(),
  model: z.string().optional(),
});
export type ConverseResponse = z.infer<typeof ConverseResponseSchema>;

// Export Resume Profile & Grounding Schemas (Prompt 6D)
export * from './resumeProfile';


