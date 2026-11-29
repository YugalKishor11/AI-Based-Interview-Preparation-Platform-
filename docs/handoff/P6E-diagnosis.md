# P6E Forensic Diagnosis & Reconciliation Report
**Date**: 2026-11-29  
**Engineer**: Staff Full-Stack / Conversational AI Specialist  
**Status**: Root Causes Verified with File and Line Proof  

---

## 1. Executive Summary & Hypotheses Verification

| Hypothesis | Status | Evidence (File & Line) | Root Cause |
| :--- | :--- | :--- | :--- |
| **H1: Fixed question queue is the source** | **CONFIRMED** | `LiveRoomPage.tsx:254-269`, `LiveRoomPage.tsx:683`, `conversationEngine.ts:261-262` | `LiveRoomPage` instantiated `questionSeeds` from `QUESTION_SEEDS` (`Distributed Rate Limiting`, `Caching Topologies`, `Database Sharding`). `callNextTurnApi` explicitly passed `nextQuestionSeedText: nextSeed?.seed_question` to the engine. In `conversationEngine.ts`, prompt rules 4 and 4b explicitly ordered the LLM: `then naturally ask the next question: "${params.nextQuestionSeedText}"`. |
| **H2: Resume profile missing / unconfirmed** | **CONFIRMED** | `SetupWizardPage.tsx:263-270`, `DeviceCheckPage.tsx:185-195` | When finishing the Setup Wizard, `candidateProfile` was never stored in `prepsphere_current_plan` or `prepsphere_plan_${sessionId}`. Only a simple string array of skill names (`prepsphere_resume_tech`) was saved. `LiveRoomPage` defaulted `targetRole` to `'Staff Software Engineer'` and had zero access to the candidate's projects or evidence snippets. |
| **H3: Earlier prompts partly implemented or unwired** | **CONFIRMED** | `LiveRoomPage.tsx:26`, `git grep` in `src/features/room/` | `groundedPlanner.ts`, `rolePacks.ts`, and `speechDeduplication.ts` were created and tested in isolation in `tests/resume-grounding.test.ts`, but were **never imported or wired into `LiveRoomPage.tsx`**. The live room component was still running the Prompt 6C static seed queue. |
| **H4: No topic-change / consistency check** | **CONFIRMED** | `conversationEngine.ts:262`, `decisionPolicy.ts:167` | When the candidate asked to pivot, `decisionPolicy` returned `acknowledge_and_pivot`, but prompt rule 4b forced the LLM to output `${params.nextQuestionSeedText}`, which was the next static backend question. The reply promised to pivot ("Understood, let's pivot away from counters...") while immediately reciting the next backend caching question. |
| **H5: Doubled STT text** | **CONFIRMED** | `LiveRoomPage.tsx:322`, `LiveRoomPage.tsx:336` | In `LiveRoomPage.tsx`, `adapter.onPartial` set `accumulatedSpeechRef.current = partialText`. Then, when speech finalized, `adapter.onFinal` executed: `accumulatedSpeechRef.current = (accumulatedSpeechRef.current + ' ' + turn.text).trim()`. Because `turn.text` was appended to the already-populated `partialText`, the entire utterance was duplicated (`"text text"`). Furthermore, `speechDeduplication.ts` was never invoked in `handleSubmitAnswer`. |
| **H6: Header labels & latency hardcoded** | **CONFIRMED** | `LiveRoomPage.tsx:835`, `LiveRoomPage.tsx:872`, `CaptionBar.tsx:41` | `LiveRoomPage.tsx:835` hardcoded `<span>Gemini 3.8 Flash Live</span>`, `LiveRoomPage.tsx:872` hardcoded `<span>24ms Live</span>`, and `CaptionBar.tsx:41` rendered `{sttAdapterName}` ("Browser Recognition") even when the interviewer was speaking. |
| **H7: Challenging persona is defensive/judgmental** | **CONFIRMED** | `conversationEngine.ts:285`, `LiveRoomPage.tsx:46` | The system prompt instructed the model that off-domain topics were "core fundamentals we need to evaluate", leading the AI to argue with the candidate when they stated a topic was outside their domain. |

---

## 2. Earlier Steps Audit (C0–C10 & D0–D12)

| Module / Step | Implementation Status | On Live Path? | Proof / Location |
| :--- | :--- | :--- | :--- |
| **C0: Real-time Telemetry Debug Panel** | Implemented | Partially | `src/features/room/ConversationDebugPanel.tsx` exists, but was missing live build ID, profile ID, loaded project count, and current thread ID. |
| **C1–C2: 4-Phase Pipeline & Decision Engine** | Implemented | Yes, but constrained | `src/shared/ai/conversationEngine.ts` and `decisionPolicy.ts` ran, but were force-fed static seeds via `nextQuestionSeedText`. |
| **C3: Dynamic Question Seeds** | Implemented (Legacy) | Yes (Caused Bug) | `src/data/taxonomy/questionSeeds.ts` had static system design seeds that overrode candidate domain. |
| **C4–C5: Non-Judgmental Probing & Anti-Sycophancy** | Implemented | Partial | System prompt still contained defensive instructions when candidate pushed back on domain. |
| **C6–C10: Session Continuity & Edge Functions** | Implemented | Yes | Session state saved to localStorage; edge functions deployed. |
| **D1: Resume Profile Schema & Extraction** | Implemented | **No (Not Wired)** | `src/data/contracts/resumeProfile.ts` and `geminiService.extractCandidateProfile` extracted projects, but `SetupWizardPage.tsx` did not attach profile to `prepsphere_plan_${sessionId}`. |
| **D2: Role Packs & Competency Trees** | Implemented | **No (Not Wired)** | `src/data/taxonomy/rolePacks.ts` defined 14 AI/ML competencies and `isTopicBannedForRole`, but was never imported in `LiveRoomPage.tsx`. |
| **D3–D4: Grounded Planner & Fingerprints** | Implemented | **No (Not Wired)** | `src/shared/ai/groundedPlanner.ts` was only called in unit tests; `LiveRoomPage.tsx` did not import or call it. |
| **D5–D6: Topic Pivots & Speech Deduplication** | Implemented | **No (Not Wired)** | `speechDeduplication.ts` was tested in `tests/resume-grounding.test.ts`, but never imported in `LiveRoomPage.tsx`. |
| **D7–D8: Honest Badges & Role Tab** | Not Implemented in Room | **No** | Strings remained hardcoded in `LiveRoomPage.tsx:835` (`Gemini 3.8 Flash Live`), `:872` (`24ms Live`), and `:1041` (`Code & Design`). |
| **D9–D12: Report Grounding & Documentation** | Implemented | Yes | Reports ground in transcript; documentation created. |

---

## 3. End-to-End Turn Trace

1. **Candidate Audio Ingestion**: Candidate says *"this is not related to my domain"*.
2. **STT Duplication**: `adapter.onPartial` sets `accumulatedSpeechRef.current = "this is not related to my domain"`. Next, `adapter.onFinal` appends `turn.text` to `accumulatedSpeechRef.current`, resulting in:
   `"this is not related to my domain this is not related to my domain"`.
3. **Question Origin**: `LiveRoomPage.tsx:254` calls `selectQuestionSeeds`, which loaded:
   - Index 0: `seed-backend-rate-limiter` (*"Design a high-throughput, multi-tenant distributed rate limiter..."*)
   - Index 1: `seed-backend-caching-resilience` (*"Caching Topologies & Cache Invalidation: How do you mitigate clock skew... thundering herd..."*)
   - Index 2: `seed-backend-sharding` (*"Database Sharding & Partitioning keys..."*)
4. **Backend Payload to LLM**:
   `LiveRoomPage.tsx:683` calls `conversationEngine.executeTurn` with:
   `nextQuestionSeedText: "How do you mitigate clock skew and synchronized time windows across geographically dispersed nodes without heavy two-phase locking?"`
5. **Prompt Sent to LLM (Resume Redacted)**:
   ```
   Candidate's Response: "this is not related to my domain this is not related to my domain"
   Current Question Text: "Design a high-throughput, multi-tenant distributed rate limiter..."
   Next Question if advancing: "How do you mitigate clock skew and synchronized time windows..."
   Instructions:
   4b. If move is "acknowledge_and_pivot", acknowledge the pivot request naturally (e.g. "Understood, let's pivot:"), then introduce the next question: "How do you mitigate clock skew and synchronized time windows..."
   ```
6. **Result**: The LLM outputs: *"Understood, let's pivot away from counters... How do you mitigate clock skew and cache invalidation?"*, directly contradicting the candidate's request and repeating off-domain questions.

---

## 4. Source of Static Questions

- **"Distributed Rate Limiting"**: `src/data/taxonomy/questionSeeds.ts:32`, `src/features/room/LiveRoomPage.tsx:49`, `src/data/mock/seed.ts:84`.
- **"thundering herd / cache invalidation"**: `src/data/taxonomy/questionSeeds.ts:59`, `src/features/room/LiveRoomPage.tsx:53`.
- **"sharding keys / partitioning"**: `src/data/taxonomy/questionSeeds.ts:75`, `src/features/room/LiveRoomPage.tsx:61`.

---

## 5. Build & Environment Proof

- **Frontend Git Commit**: `fad8e1b` (verified via `git log -n 1`).
- **Dev Server**: Vite v6.4.6 running unsandboxed on `http://localhost:5173/` (`task-6029`).
- **Supabase Project**: `xqmvryoisroprakmkvxt.supabase.co`.
- **Active Model Env**: `VITE_GEMINI_MODEL=gemini-flash-lite-latest`.
