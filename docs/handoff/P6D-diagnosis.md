# PrepSphere — Prompt 6D Forensic Diagnosis Report
**Document:** `/docs/handoff/P6D-diagnosis.md`  
**Milestone:** Prompt 6D Diagnostic Phase (D0)  
**Date:** 2026-11-29  
**Investigator:** Principal AI & Recruiting-Tech Engineer  
**Status:** ALL 8 HYPOTHESES (H1-H8) CONFIRMED WITH EMPIRICAL CODE EVIDENCE  

---

## 1. Executive Summary & Root Cause Confirmation
Based on the live screen evidence where an AI/ML candidate received generic backend rate limiting & caching questions, was ignored when asking to pivot to AI/ML, had text duplicated by STT, and saw hardcoded "Gemini 3.8 Flash Live / 24ms Live" badges, a comprehensive code audit was conducted.

Every single hypothesis ($H_1$ to $H_8$) has been confirmed with file and line citations.

---

## 2. Hypothesis Table & Empirical Evidence

| Hypothesis | Status | Evidence (File & Line) | Root Cause Analysis | Fix in Prompt 6D |
| :--- | :---: | :--- | :--- | :--- |
| **H1: Questions from static bank, not resume** | **CONFIRMED** | `src/data/taxonomy/questionSeeds.ts:28-65` & `LiveRoomPage.tsx:265-278` | `questionSeeds.ts` holds a static array of 8 seeds where seeds 1-3 are generic backend system design (`seed-backend-rate-limiter`, `seed-backend-caching-resilience`, `seed-backend-data-replication`). `LiveRoomPage` initialised directly from this array without calling any resume question planner. | Replace static bank with dynamic resume-grounded planner `planInterview` (D3). |
| **H2: Parsed profile missing, empty or unconfirmed** | **CONFIRMED** | `src/features/setup/SetupWizardPage.tsx:106-109` & `src/data/supabase/sessionsRepo.ts:131-155` | `SetupWizardPage` only stored `summary` and `skills: string[]` in `localStorage`. It extracted zero structured `projects[]`, no `evidence_snippet`, no verbatim grounding, and never verified the profile before starting. `sessionsRepo.create` never invoked the planner. | Implement structured `CandidateProfileSchema`, server-verified evidence snippets, and pre-interview confirmation card (D1). |
| **H3: Role family detection absent or defaults to software** | **CONFIRMED** | `SetupWizardPage.tsx:56`, `DeviceCheckPage.tsx:175`, `questionSeeds.ts:287` | `SetupWizardPage` defaulted `role` to `'Staff Software Engineer'` and `type` to `'system-design'`. `questionSeeds.ts:287` hardcoded `if (targetFamily.includes('software')) score += 5` to backend seeds, guaranteeing rate limiting for all candidates. | Implement automatic role family classification (AI/ML, Data, Software, Product, etc.) from resume text with user confirmation (D1 & D2). |
| **H4: Next Question reads from bank instead of planner** | **CONFIRMED** | `LiveRoomPage.tsx:718-735` & `LiveRoomPage.tsx:148-160` | `handleNextQuestion` simply executed `nextPos = currentPos + 1`, reading the next static item from `questionSeeds` (which was the caching question). It never queried the planner or validated role relevance. | Route `Next Question` and `Next Problem` through the dynamic grounded planner (D3 & D8). |
| **H5: No topic-change intent; AI promises pivot then ignores** | **CONFIRMED** | `src/shared/ai/decisionPolicy.ts:4-18` & `src/shared/ai/conversationEngine.ts:185` | `TurnIntent` had no `topic_change_request`. The candidate's request was treated as `skip_request`, causing `decideNextMove` to advance to `nextPos = 1` (the backend caching seed). The LLM said *"No problem, let's pivot"*, but was fed the hardcoded caching seed! | Add `topic_change_request`, extract requested sub-area, and enforce Consistency Guard before reply generation (D5). |
| **H6: Question repeated after weak answer with judgmental tone** | **CONFIRMED** | `src/shared/ai/decisionPolicy.ts:230-240` & `conversationEngine.ts:186` | When candidate answered *"it is done by testing"*, intent was `low_effort`. Step 1 of the ladder issued `move: 'ask_again'`, which literally repeated `currentQuestionText` with judgmental template *"That response was a bit off-track"*. | Replace judgmental phrases with neutral domain-specific probing tied to candidate resume projects (D5). |
| **H7: Browser STT concatenates interim + final results** | **CONFIRMED** | `LiveRoomPage.tsx:321-337` & `browserSpeechAdapter.ts:86-115` | `adapter.onPartial` assigned `accumulatedSpeechRef.current = partialText`. Then `adapter.onFinal` did `accumulatedSpeechRef.current = (accumulatedSpeechRef.current + ' ' + turn.text).trim()`, duplicating the exact sentence twice! | Isolate interim text strictly to live visual captions; append only `isFinal` to final speech; add n-gram boundary deduplication (D6). |
| **H8: Status labels are cosmetic / hardcoded** | **CONFIRMED** | `LiveRoomPage.tsx:835` & `LiveRoomPage.tsx:873` | The header badge literally hardcoded `Gemini 3.8 Flash Live` when `isGeminiConfigured()` was true, and `24ms Live` as static JSX text, regardless of active model or real network latency. | Replace with live facts: active model from env, real STT provider badge, and measured end-of-speech to audio latency in ms (D7). |

---

## 3. Repositories & Grep Audit of Legacy Question Sources

All occurrences of static question strings found in the codebase:
- `src/data/taxonomy/questionSeeds.ts`: Lines 20-260 (Rate limiting, Caching topologies, Sharding, Frontend rendering, API contracts).
- `src/features/room/LiveRoomPage.tsx`: Line 42 (`SCRIPTED_QUESTIONS` catalog of 6 rate-limiter questions).
- `src/data/taxonomy/roleFamilies.ts`: Default question lists used as legacy fallbacks.
- `supabase/functions/next-turn/index.ts`: Lines 18-60 (`DEFAULT_FALLBACK_QUESTIONS` rate-limiter bank).
- `src/features/room/CodePanel.tsx`: Lines 1-10 (Hardcoded JavaScript & Python rate-limiter template).

Every one of these static banks will be eliminated from real candidate paths and replaced with resume-grounded questions.

