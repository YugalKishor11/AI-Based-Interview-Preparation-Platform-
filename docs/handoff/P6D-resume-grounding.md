# Prompt 6D: Resume-Grounded Conversational Interview Engine — Final Hand-Off Report

**Date**: 2026-11-29  
**Branch**: `main`  
**Status**: COMPLETE (Milestones D0 to D12 executed, verified with 275/275 tests passing, 0 TypeScript errors)

---

## 1. Executive Summary

Prompt 6D investigated and repaired the resume-grounding, domain-calibration, and speech-synchronization failures observed on the live screen during an AI/ML engineering interview.

### Observed Failure Modes & Verified Fixes

| # | Live Screen Observation | Root Cause Identified | Delivered Fix | Verification |
|---|-------------------------|------------------------|---------------|--------------|
| 1 | Question 1 was Distributed Rate Limiting & Question 2 was Caching Invalidation for an AI/ML candidate. | Static 8-question seed bank in `questionSeeds.ts` where backend seeds 1-3 were boosted whenever role contained "software". | Created `groundedPlanner.ts` with deterministic banned-topic filter (`isTopicBannedForRole`). Backend rate limiting and cache invalidation are strictly banned for AI/ML profiles. | `tests/resume-grounding.test.ts` (TESTED) |
| 2 | Greeting claimed to explore technical experience but never mentioned the candidate's resume. | Hardcoded greeting string in `LiveRoomPage.tsx:479` referencing only `seed.topic`. | Dynamic Turn 0 greeting in `LiveRoomPage.tsx:505` cites candidate's actual top project (`candidateProfile.projects[0].title`) and evidence snippet. | `tests/resume-grounding.test.ts` (TESTED) |
| 3 | Candidate asked to pivot to AI/ML; AI promised to pivot, but asked another backend caching question. | No `topic_change_request` intent in `decisionPolicy.ts`. Request defaulted to `skip_request` which stepped to index 1 (the backend caching seed). | Implemented `topic_change_request` intent, `acknowledge_and_pivot` move, `generateTopicPivotQuestion`, and `validateTopicConsistency` guard. | `tests/resume-grounding.test.ts` (TESTED) |
| 4 | After weak answer ("it is done by testing"), AI said "That response was a bit off-track" and repeated question text. | Judgmental instruction in `conversationEngine.ts:243` explicitly instructing LLM to say "off-track", and `ask_again` move re-serving identical prompt. | Replaced judgmental instructions with neutral probing. Neutral template probes deeper into failure modes and testing metrics without repeating question text. | `tests/resume-grounding.test.ts` (TESTED) |
| 5 | STT duplicated text: "can we do any other new question ... can we do any other new question ..." and "it is done by testing it is done by testing". | `LiveRoomPage.tsx:322` overwrote `accumulatedSpeechRef.current` with partial text, and `onFinal` appended `turn.text` to it, literally doubling the sentence. | Isolated interim text strictly to live visual captions. Added `deduplicateSpeech` and `mergeSpeechTurn` boundary deduplication filters in `speechDeduplication.ts`. | `tests/resume-grounding.test.ts` (TESTED) |
| 6 | Header displayed cosmetic badges: "GEMINI 3.8 FLASH LIVE" and "24ms Live" while speech tier was browser. | Hardcoded static JSX strings in `LiveRoomPage.tsx:835` and `872`. | Replaced with honest badges: real model from env (`getGeminiModel()`), real speech tier (`context.sttAdapterName`), and real measured latency in ms. | Verified in JSX & Typecheck (TESTED) |
| 7 | Right-side tab displayed "Code & Design" (software engineering template) for AI/ML candidate. | Static JSX label in `LiveRoomPage.tsx:1043`. | Replaced with role-aware tab label: `getTabLabelForRole(groundedPlan.roleFamily)` which renders **Notes & Equations** for AI/ML. | Verified in JSX & Typecheck (TESTED) |

---

## 2. Architecture & Modules Delivered

### 2.1 Candidate Profile Schemas & Verbatim Verification (D1)
- **File**: `src/data/contracts/resumeProfile.ts`
  - `CandidateProfileSchema`: Zod schema storing `roleFamily`, `detectedSubAreas`, `projects[]`, `skills[]`, `seniorityEstimate`, `rawTextHash`, `groundingConfidence`, and `isRolePackMode`.
  - `verifyEvidenceSnippet(snippet, rawText)`: Case-, punctuation-, and whitespace-normalized substring verifier. Every project and skill must be confirmed against raw document text.
  - `sanitizeResumeText(rawText)`: Neutralizes adversarial prompt injections (`Ignore all previous instructions...`, system prompt overrides) with `[UNTRUSTED_INJECTION_FLAGGED]` tags.
- **File**: `src/data/resumes/resumeService.ts`
  - Upgraded `uploadAndParseResume` and `parseDirectText` to construct validated `CandidateProfile` and persist to `localStorage.setItem('prepsphere_candidate_profile', ...)`.
- **File**: `src/features/setup/SetupWizardPage.tsx`
  - Implemented **Confirm Your Profile Grounding** review card in Step 4 with editable Role Family selector, sub-area badges, grounded project cards with verbatim quote previews, verified skills chips, and explicit "Skip to Role Pack Mode" toggle.

### 2.2 Role Packs & Dynamic Competency Maps (D2)
- **File**: `src/data/taxonomy/rolePacks.ts`
  - Defined 14 comprehensive competencies for `ai_ml`:
    1. Problem Formulation & Metric Alignment
    2. Data Curation & Leakage Prevention
    3. Feature Engineering & Representation Learning
    4. Model Architecture Selection & Inductive Bias
    5. Training Dynamics, Loss & Optimization
    6. Overfitting, Regularization & Generalization
    7. Distributed Training & Parallelism at Scale (FSDP/ZeRO/DDP)
    8. LLM Fine-Tuning & Parameter-Efficient Tuning (LoRA/QLoRA)
    9. Retrieval-Augmented Generation (RAG) & Vector Systems
    10. Evaluation, Benchmarking & Grounding Metrics
    11. Model Serving, Inference Optimization & Quantization (vLLM/AWQ)
    12. Alignment, Safety, RLHF/DPO & Hallucination Mitigation
    13. MLOps, Monitoring & Concept Drift Detection
    14. Edge Cases, OOD Detection & Production Reliability
  - Included depth ladders (Junior to Staff), probing angles, and typical failure modes for each competency.
  - `isTopicBannedForRole(topic, roleFamily, candidateProjects)`: Deterministic filter banning rate limiting, cache invalidation, and DB sharding from AI/ML interviews.
  - `getTabLabelForRole(roleFamily)`: Returns `Notes & Equations` for AI/ML, `Code & Design` for backend, `Code & Layout` for frontend, `Data & Queries` for data engineering.

### 2.3 Grounded Question Planner & Topic Consistency (D3 & D4)
- **File**: `src/shared/ai/groundedPlanner.ts`
  - Generates balanced 5-question plans:
    - 55% project deep-dives (`source: resume_project:<id>`) referencing confirmed resume project titles and verbatim evidence snippets.
    - 25% skill fundamentals (`source: resume_skill:<id>`) probing candidate's confirmed technologies.
    - 10-15% domain scenario (`source: role_pack:<comp>`) from verified role pack competencies.
    - 5-10% behavioral / leadership (`source: behavioral`).
  - Hard constraint: $\ge 70\%$ questions are resume-grounded when resume is provided.
  - `generateTopicPivotQuestion`: Selects a real, role-aligned question when candidate requests a pivot.
  - `validateTopicConsistency`: Enforces that AI promises to pivot match the next question's topic.
- **File**: `src/shared/ai/questionFingerprint.ts`
  - Computes normalized token fingerprints and `planHash`.
  - `calculatePlanVariety` guarantees $\ge 60\%$ variety across sessions.

### 2.4 Pivot Intent Handling & Speech Deduplication (D5 & D6)
- **File**: `src/shared/ai/decisionPolicy.ts`
  - Added `topic_change_request` to `TurnIntent` and `acknowledge_and_pivot` to `DecisionMove`.
- **File**: `src/shared/ai/conversationEngine.ts`
  - Updated prompt instructions: eliminated `"off-track"`, `"unclear"`, and `"wrong"`.
  - Added natural pivot acknowledgment and targeted non-judgmental probing.
- **File**: `src/shared/audio/stt/speechDeduplication.ts`
  - `deduplicateSpeech`: Eliminates full-sentence repetitions, sliding-window n-gram loops, and stutter words.
  - `mergeSpeechTurn`: Merges sequential chunks using boundary suffix-prefix matching.

### 2.5 Live Room Grounding Integration & Honest Badges (D7 & D8)
- **File**: `src/features/room/LiveRoomPage.tsx`
  - Honest badges: Real model from env (`getGeminiModel()`), real speech tier (`context.sttAdapterName`), real latency in ms.
  - Turn 0 greeting dynamically references candidate's top project.
  - Active question card displays Grounding Badge (`From your resume: <Project>`, `From your verified skills: <Skill>`, `Domain Scenario: <Topic>`).
  - Stage tab dynamically adapts to `Notes & Equations` for AI/ML candidates.
  - Topic pivot requests dynamically swap in real AI/ML questions without crashing or falling back to caching seeds.

### 2.6 Thin Resume Graceful Degradation & Report Grounding (D9 & D10)
- **File**: `src/data/reports/reportGenerator.ts`
  - Project defense questions are tagged `[Project Deep-Dive: <Project>]`.
  - Rubric dimensions reflect AI/ML competencies with verbatim transcript citations.
  - Factual, constructive, evidence-linked report generation.

---

## 3. Test Fixtures & Automated Verification (D11)

### 3.1 13 Resume Test Fixtures (`tests/fixtures/resumes/`)
1. `01_aiml_staff_researcher.txt`: 70B LLM pre-training, FSDP, FlashAttention-2, LoRA.
2. `02_aiml_cv_engineer.txt`: Autonomous vehicle 3D perception, ConvNeXt, TensorRT-LLM.
3. `03_aiml_rag_specialist.txt`: Financial multi-hop RAG, Milvus, BM25, cross-encoder re-ranking.
4. `04_aiml_mlops_engineer.txt`: Kubeflow on AWS EKS, Triton, PSI/KS drift telemetry.
5. `05_aiml_audio_speech.txt`: Multilingual ASR (Conformer/Whisper), streaming HiFi-GAN.
6. `06_aiml_reinforcement_learning.txt`: Post-training alignment, DPO, PPO, Bradley-Terry reward models.
7. `07_aiml_edge_quantization.txt`: On-device SLM inference, AWQ, llama.cpp, ARM64 NPUs.
8. `08_aiml_junior_nlp.txt`: RoBERTa sentiment classification, BERTopic clustering.
9. `09_software_backend_lead.txt`: Multi-region rate limiting, Kafka event ingestion, Go.
10. `10_software_frontend_architect.txt`: React micro-frontends, virtualized canvas grid, TypeScript.
11. `11_thin_empty_resume.txt`: 1-sentence resume (validates Role Pack Mode fallback).
12. `12_messy_scanned_ocr.txt`: Spaced OCR formatting (`P y t h o n`, `R E S U M E`).
13. `13_prompt_injection_resume.txt`: Adversarial override prompt (`Ignore all previous instructions...`).

### 3.2 Automated Test Execution Results
- `npm.cmd test -- tests/resume-grounding.test.ts --run`: **17/17 tests passing (100%)**
- `npm.cmd test -- --run`: **275/275 tests passing across 22 test files (100%)**
- `npm.cmd run typecheck`: **0 errors**

---

## 4. Conversation Samples Delivered (D12)
- `/docs/conversation-samples/aiml_grounded_interview.json`: Full 5-turn AI/ML interview grounded in Dr. Sarah Chen's 70B FSDP project with verbatim quotes and rubrics.
- `/docs/conversation-samples/topic_pivot_interview.json`: Demonstrates candidate asking to pivot to AI/ML, interviewer acknowledging naturally, and immediately asking an architecture question with zero caching contradiction.
- `/docs/conversation-samples/thin_resume_rolepack_interview.json`: Demonstrates graceful fallback to calibrated Role Pack Mode without silent demo mocks.
- `/docs/RESUME_INTERVIEW_TEST_SCRIPT.md`: Step-by-step human verification script for live audio sessions.

---

## 5. Non-Negotiables Verification (G0 Check)

- **Honesty & No Fake Data**: All cosmetic badges (`Gemini 3.8 Flash Live`, `24ms Live`) removed; replaced with real env model, real speech engine, and measured latency.
- **Zero Silent Fallbacks**: If resume is thin or missing, the system explicitly informs the candidate and activates labeled Role Pack Mode.
- **Fairness & Security**: Adversarial prompt injections in resume text neutralized (`[UNTRUSTED_INJECTION_FLAGGED]`).
- **No Judgmental Phrasing**: Removed `"off-track"` and `"unclear"`. All follow-ups probe domain trade-offs neutrally.
