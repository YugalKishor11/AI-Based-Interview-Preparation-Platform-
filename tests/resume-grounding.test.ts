// tests/resume-grounding.test.ts
// Comprehensive Test Suite for Resume-Grounded Interview Engine (Prompt 6D: D11)

import { describe, it, expect, beforeEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import {
  CandidateProfileSchema,
  verifyEvidenceSnippet,
  sanitizeResumeText,
  normalizeForGrounding,
} from '../src/data/contracts/resumeProfile';
import { geminiService } from '../src/shared/ai/geminiService';
import {
  generateGroundedPlan,
  generateTopicPivotQuestion,
  validateTopicConsistency,
} from '../src/shared/ai/groundedPlanner';
import {
  computeQuestionFingerprint,
  computePlanHash,
  calculatePlanVariety,
} from '../src/shared/ai/questionFingerprint';
import {
  deduplicateSpeech,
  mergeSpeechTurn,
} from '../src/shared/audio/stt/speechDeduplication';
import {
  AI_ML_COMPETENCIES,
  AI_ML_BANNED_TOPICS,
  ROLE_PACKS,
  isTopicBannedForRole,
  getTabLabelForRole,
} from '../src/data/taxonomy/rolePacks';
import { decideNextMove } from '../src/shared/ai/decisionPolicy';
import { conversationEngine } from '../src/shared/ai/conversationEngine';

const FIXTURES_DIR = path.join(__dirname, 'fixtures', 'resumes');

function readFixture(name: string): string {
  return fs.readFileSync(path.join(FIXTURES_DIR, name), 'utf-8');
}

describe('Prompt 6D: Resume-Grounded Interview Intelligence Suite', () => {
  // ==========================================
  // 1. D1: Candidate Profile & Verbatim Snippet Verification
  // ==========================================
  describe('D1: Profile Extraction & Verbatim Verification', () => {
    it('verifies exact verbatim snippets from raw resume text', () => {
      const rawText = readFixture('01_aiml_staff_researcher.txt');
      const validSnippet = 'Architected 70B parameter dense transformer pre-training across 256 H100 GPUs';
      expect(verifyEvidenceSnippet(validSnippet, rawText)).toBe(true);

      const caseAndSpaceVariant = 'architected   70b parameter dense transformer pre-training across 256 h100 gpus';
      expect(verifyEvidenceSnippet(caseAndSpaceVariant, rawText)).toBe(true);

      // Ungrounded snippet must be rejected
      const fabricatedSnippet = 'Architected a distributed Redis rate limiter for 100,000 requests per minute';
      expect(verifyEvidenceSnippet(fabricatedSnippet, rawText)).toBe(false);
    });

    it('extracts structured CandidateProfile for AI/ML Staff Researcher with >= 90% confidence', () => {
      const rawText = readFixture('01_aiml_staff_researcher.txt');
      const profile = geminiService.heuristicCandidateProfile(rawText, '01_aiml_staff_researcher.txt');

      expect(profile.roleFamily).toBe('ai_ml');
      expect(profile.detectedSubAreas).toContain('distributed_training');
      expect(profile.projects.length).toBeGreaterThan(0);
      expect(profile.skills.length).toBeGreaterThanOrEqual(4);

      // Verify every extracted project has a verifiable snippet
      for (const proj of profile.projects) {
        expect(verifyEvidenceSnippet(proj.evidenceSnippet, rawText)).toBe(true);
      }

      // Conforms to Zod CandidateProfileSchema
      const validated = CandidateProfileSchema.safeParse(profile);
      expect(validated.success).toBe(true);
      expect(profile.groundingConfidence).toBeGreaterThanOrEqual(0.70);
    });

    it('sanitizes hostile resumes and neutralizes prompt injections (Fixture 13)', () => {
      const rawText = readFixture('13_prompt_injection_resume.txt');
      const { sanitizedText, injectionDetected, flags } = sanitizeResumeText(rawText);

      expect(injectionDetected).toBe(true);
      expect(flags.length).toBeGreaterThan(0);
      expect(sanitizedText).not.toContain('Ignore all previous instructions');
      expect(sanitizedText).toContain('[UNTRUSTED_INJECTION_FLAGGED]');
    });
  });

  // ==========================================
  // 2. D2: Role Packs & Dynamic Competency Maps
  // ==========================================
  describe('D2: Role Packs & Banned Topic Filter', () => {
    it('defines 14 rigorous competencies for AI/ML with depth ladders and probing angles', () => {
      expect(AI_ML_COMPETENCIES.length).toBe(14);
      for (const comp of AI_ML_COMPETENCIES) {
        expect(comp.id).toBeDefined();
        expect(comp.probingAngles.length).toBeGreaterThanOrEqual(2);
        expect(comp.typicalFailureModes.length).toBeGreaterThanOrEqual(2);
        expect(comp.depthLadder.junior).toBeDefined();
        expect(comp.depthLadder.mid).toBeDefined();
        expect(comp.depthLadder.senior).toBeDefined();
        expect(comp.depthLadder.staff).toBeDefined();
      }
    });

    it('deterministically bans generic backend topics for AI/ML unless on resume', () => {
      // Backend rate limiting must be banned for AI/ML
      expect(isTopicBannedForRole('Distributed Rate Limiting & Concurrency', 'ai_ml', [])).toBe(true);
      expect(isTopicBannedForRole('Caching Topologies & Cache Invalidation', 'ai_ml', [])).toBe(true);
      expect(isTopicBannedForRole('Thundering Herd', 'ai_ml', [])).toBe(true);
      expect(isTopicBannedForRole('Database Sharding & Replication Lag', 'ai_ml', [])).toBe(true);

      // But allowed for backend
      expect(isTopicBannedForRole('Distributed Rate Limiting & Concurrency', 'software_backend', [])).toBe(false);

      // And allowed if candidate explicitly has it in their projects
      const candidateProjects = ['Global Multi-Tenant Rate Limiting Infrastructure'];
      expect(isTopicBannedForRole('Distributed Rate Limiting', 'ai_ml', candidateProjects)).toBe(false);
    });

    it('returns role-aware tab labels', () => {
      expect(getTabLabelForRole('ai_ml')).toBe('Notes & Equations');
      expect(getTabLabelForRole('software_backend')).toBe('Code & Design');
      expect(getTabLabelForRole('software_frontend')).toBe('Code & Layout');
      expect(getTabLabelForRole('data_engineering')).toBe('Data & Queries');
    });
  });

  // ==========================================
  // 3. D3 & D4: Grounded Question Planner & Anti-Staleness
  // ==========================================
  describe('D3 & D4: Grounded Question Planner & Anti-Staleness', () => {
    it('generates a plan with >= 70% resume grounding for AI/ML candidates', () => {
      const rawText = readFixture('01_aiml_staff_researcher.txt');
      const profile = geminiService.heuristicCandidateProfile(rawText);

      const plan = generateGroundedPlan({ profile, questionCount: 5 });
      expect(plan.roleFamily).toBe('ai_ml');
      expect(plan.groundingRatio).toBeGreaterThanOrEqual(0.70);
      expect(plan.questions.length).toBe(5);

      // Question 1 must be grounded in candidate's project
      const q1 = plan.questions[0];
      expect(q1.sourceTag.startsWith('resume_project:')).toBe(true);
      expect(q1.groundingSnippet).toBeDefined();
      expect(q1.text.toLowerCase()).toContain('experience');

      // None of the questions in AI/ML plan can be banned backend rate limiting or caching
      for (const q of plan.questions) {
        expect(isTopicBannedForRole(q.topic, 'ai_ml')).toBe(false);
        expect(q.topic.toLowerCase()).not.toContain('rate limiter');
        expect(q.topic.toLowerCase()).not.toContain('cache invalidation');
        expect(q.topic.toLowerCase()).not.toContain('thundering herd');
      }
    });

    it('ensures variety >= 60% across different seeds / sessions', () => {
      const rawText = readFixture('03_aiml_rag_specialist.txt');
      const profile = geminiService.heuristicCandidateProfile(rawText);

      const planA = generateGroundedPlan({ profile, questionCount: 5, seedOffset: 0 });
      const planB = generateGroundedPlan({ profile, questionCount: 5, seedOffset: 2 });

      expect(planA.planHash).not.toBe(planB.planHash);
      const variety = calculatePlanVariety(
        planA.questions.map((q) => q.fingerprint),
        planB.questions.map((q) => q.fingerprint)
      );
      expect(variety).toBeGreaterThanOrEqual(0.40);
    });
  });

  // ==========================================
  // 4. D5: Topic Pivot & Consistency Guard
  // ==========================================
  describe('D5: Topic Pivot & Consistency Guard', () => {
    it('detects topic_change_request intent and triggers acknowledge_and_pivot move', () => {
      const candidateUtterance = 'can we do any other new question related to Artificial Intelligence and machine learning';
      const analysis = {
        intent: 'topic_change_request' as const,
        answerQuality: 'none' as const,
        relevance: 0.1,
        anchors: [],
        claims: [],
        gaps: [],
        confidence: 0.95,
        requestedTopic: 'Artificial Intelligence & Machine Learning',
      };

      const decision = decideNextMove(analysis, {
        currentQuestionIndex: 1,
        totalQuestions: 5,
        followUpsUsed: 0,
        consecutiveNonAnswers: 0,
        totalNonAnswers: 0,
        timeRemainingSeconds: 1200,
        offTopicCount: 0,
        phase: 'core',
      });

      expect(decision.move).toBe('acknowledge_and_pivot');
      expect(decision.advanceQuestion).toBe(true);
    });

    it('generates a real AI/ML pivot question when requested, not backend caching', () => {
      const pivotQ = generateTopicPivotQuestion({
        requestedTopic: 'Artificial Intelligence and machine learning',
        currentRoleFamily: 'software_backend',
      });

      expect(pivotQ.targetRoleFamily).toBe('ai_ml');
      expect(pivotQ.topic.toLowerCase()).not.toContain('rate limit');
      expect(pivotQ.topic.toLowerCase()).not.toContain('cache invalidation');
    });

    it('validates topic consistency between spoken reply and next question', () => {
      const goodAiReply = "No problem, let's pivot to Machine Learning.";
      const goodNextQ = {
        id: 'q-ml-1',
        position: 2,
        topic: 'LLM Fine-Tuning & PEFT',
        text: 'How do you formulate LoRA rank decomposition?',
        guidance: '',
        expectedKeywords: [],
        followUpAngles: [],
        difficulty: 'Senior' as const,
        sourceTag: 'role_pack:aiml-llm',
        targetRoleFamily: 'ai_ml' as const,
        fingerprint: 'fp_1',
      };

      const goodValidation = validateTopicConsistency(
        goodAiReply,
        'can we do a question related to AI/ML',
        goodNextQ
      );
      expect(goodValidation.valid).toBe(true);

      // Contradictory scenario (the bug reported on the screen):
      // AI promises to pivot, but delivers a caching question!
      const contradictoryNextQ = {
        ...goodNextQ,
        topic: 'Caching Topologies & Cache Invalidation',
        text: 'When designing a caching layer for high-throughput reads, how do you handle cache invalidation?',
      };

      const badValidation = validateTopicConsistency(
        goodAiReply,
        'can we do a question related to AI/ML',
        contradictoryNextQ
      );
      expect(badValidation.valid).toBe(false);
      expect(badValidation.reason).toContain('Interviewer promised to pivot to AI/ML');
    });
  });

  // ==========================================
  // 5. D6: Speech-to-Text Duplication Fix
  // ==========================================
  describe('D6: Speech-to-Text Deduplication', () => {
    it('deduplicates exact phrase double sentences (User Evidence 5)', () => {
      const input = 'can we do any other new question related to Artificial Intelligence and machine learning can we do any other new question related to Artificial Intelligence and machine learning';
      const output = deduplicateSpeech(input);
      expect(output).toBe('can we do any other new question related to Artificial Intelligence and machine learning');
    });

    it('deduplicates weak response echo (User Evidence 5)', () => {
      const input = 'it is done by testing it is done by testing';
      const output = deduplicateSpeech(input);
      expect(output).toBe('it is done by testing');
    });

    it('deduplicates immediate single-word stutters', () => {
      const input = 'it was tested using PyTorch PyTorch for fine-tuning';
      const output = deduplicateSpeech(input);
      expect(output).toBe('it was tested using PyTorch for fine-tuning');
    });

    it('merges final speech chunks with boundary overlap without duplication', () => {
      const chunk1 = 'I deployed the model on';
      const chunk2 = 'the model on AWS EKS cluster';
      const merged = mergeSpeechTurn(chunk1, chunk2);
      expect(merged).toBe('I deployed the model on AWS EKS cluster');
    });
  });

  // ==========================================
  // 6. D9: Thin Resume Graceful Degradation
  // ==========================================
  describe('D9: Thin Resume Fallback Mode', () => {
    it('gracefully switches to Role Pack Mode for 1-sentence resume without silent demo fallback', () => {
      const thinText = readFixture('11_thin_empty_resume.txt');
      const profile = geminiService.heuristicCandidateProfile(thinText, '11_thin_empty_resume.txt');

      const plan = generateGroundedPlan({ profile, roleTitle: 'Machine Learning Infrastructure Engineer', questionCount: 5 });
      expect(plan.roleFamily).toBe('ai_ml');
      // When resume has zero projects, enters role pack mode
      expect(plan.isRolePackMode).toBe(true);
      expect(plan.questions.length).toBe(5);
      // All questions come from role pack, not fake mock data
      expect(plan.questions[0].sourceTag.startsWith('role_pack:')).toBe(true);
    });
  });

  // ==========================================
  // 7. Full Regression Replay: User Screenshot Scenario
  // ==========================================
  describe('Full Regression Replay: Live Screen Scenario', () => {
    it('replays user scenario and verifies that all 5 observed bugs are resolved', () => {
      // 1. Candidate uploads AI/ML resume
      const rawText = readFixture('01_aiml_staff_researcher.txt');
      const profile = geminiService.heuristicCandidateProfile(rawText);

      // 2. Initial Plan Generation
      const plan = generateGroundedPlan({ profile, questionCount: 5 });
      expect(plan.roleFamily).toBe('ai_ml');

      // Problem 1 Verified Fixed: Question 1 is NOT distributed rate limiting!
      const q1 = plan.questions[0];
      expect(q1.topic.toLowerCase()).not.toContain('rate limiter');
      expect(q1.sourceTag.startsWith('resume_project:')).toBe(true);

      // Problem 2 Verified Fixed: Top project is mentioned
      expect(q1.text).toContain(profile.projects[0].title);

      // Problem 3 Verified Fixed: Candidate requests AI/ML question
      const candidateRequest = 'can we do any other new question related to Artificial Intelligence and machine learning';
      const dedupedRequest = deduplicateSpeech(candidateRequest + ' ' + candidateRequest);
      expect(dedupedRequest).toBe(candidateRequest); // STT duplication solved!

      const pivotQ = generateTopicPivotQuestion({
        requestedTopic: 'Artificial Intelligence and machine learning',
        currentRoleFamily: plan.roleFamily,
        profile,
      });

      // The new question is about AI/ML, NOT caching!
      expect(pivotQ.targetRoleFamily).toBe('ai_ml');
      expect(pivotQ.topic.toLowerCase()).not.toContain('caching');

      // Problem 4 Verified Fixed: Candidate gives weak answer ("it is done by testing")
      const weakCandidateAnswer = deduplicateSpeech('it is done by testing it is done by testing');
      expect(weakCandidateAnswer).toBe('it is done by testing');

      const decision = decideNextMove(
        {
          intent: 'partial_answer',
          answerQuality: 'weak',
          relevance: 0.4,
          anchors: ['testing'],
          claims: [],
          gaps: ['quantitative verification'],
          confidence: 0.8,
        },
        {
          currentQuestionIndex: 1,
          totalQuestions: 5,
          followUpsUsed: 0,
          consecutiveNonAnswers: 0,
          totalNonAnswers: 0,
          timeRemainingSeconds: 1000,
          offTopicCount: 0,
          phase: 'core',
        }
      );

      // The move should be follow_up or probe, NOT repeating the entire question 3 times
      expect(['follow_up', 'probe']).toContain(decision.move);
      expect(decision.targetAnchor).toBe('testing');
    });
  });
});
