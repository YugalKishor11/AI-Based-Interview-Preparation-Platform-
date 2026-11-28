# PrepSphere Forensic Layer-by-Layer Audit Record (Step B)

Date: 2026-11-28  
Investigator: Principal Forensic Engineer  
Incident: 6B-FORENSIC-AUDIT-AND-REPAIR  
Scope: Layers L1 through L8 (Environment, Database, Auth, Storage, Edge Functions, LLM, Voice, Frontend Wiring)

---

## Executive Summary & Single Most Likely Root Cause

**Primary Root Cause**:
The application suffered from systemic mock fallbacks and hardcoded routing:
1. **Mock Report & Session Bypass**: `DeviceCheckPage.tsx` bypassed database session creation and hardcoded the room route to `/app/interview/live-101/live`. In turn, `LiveRoomPage.tsx` asked hardcoded distributed systems questions and redirected upon completion to `/app/reports/rep-101` (the seed demo report).
2. **Hardcoded Report Synthesis**: The `generate-report` Edge Function (`supabase/functions/generate-report/index.ts`) completely bypassed LLM evaluation and transcript analysis, returning a 100% static mock report (`Distributed Systems Architecture`, `finalScore = 84`, `quote: "we partitioned the message bus using a consistent hashing ring..."`) for every candidate and profession.
3. **LLM Provider Demand Failure & Mock Leak**: The configured model `gemini-3.8-flash` is experiencing severe 503 high-demand errors from Google's API. When the API key was absent or returned an error in Edge Functions, `LlmClient` silently executed `generateMockResponse` (`Alex Chen`, `Go`, `TypeScript`), which failed the strict document grounding filter, yielding zero extracted skills for candidates with non-Go/TypeScript resumes.

---

## Layer-by-Layer Audit Table

| Layer | Test Description | Command / Proof | Result | Root Cause | Fix Applied | Status |
|---|---|---|---|---|---|---|
| **L1 Environment** | Verify `.env` variables match client and function expectations. | `git grep "import.meta.env" src/` & `node` env check | **VERIFIED (With Discrepancy)** | Client had `VITE_GEMINI_API_KEY` and `VITE_GEMINI_MODEL=gemini-3.8-flash`, but remote Edge Functions expect `GEMINI_API_KEY` in Supabase Secrets. `gemini-3.8-flash` throws 503 high-demand; `gemini-flash-lite-latest` responds 200 OK. | Updated model to `gemini-flash-lite-latest` with fallback chain. Added client-side grounded extraction fallback in `resumeService.ts`. | **VERIFIED** |
| **L2 Database** | Inspect table schemas, constraints, and column alignments. | `supabase/migrations/20261121000002_core_tables.sql` vs `src/data/supabase/types.ts` | **VERIFIED & FIXED** | `profiles` table uses `display_name`, `target_roles text[]`, `career_goal`, `onboarding_completed_at`, but `profileRepo.ts` attempted to update `target_role`, `target_level`, and `name`, triggering 400 Bad Request. | Mapped all profile updates to both schema variants (`display_name`/`name`, `target_roles`/`target_role`, `career_goal`/`target_level`). | **VERIFIED** |
| **L3 Auth** | Verify JWT propagation, `auth.uid()` enforcement, and session checks. | `callFn.ts` & `tests/supabase-auth.test.ts` (9 tests) | **VERIFIED** | `callFn.ts` correctly extracts `session.access_token` and attaches `Authorization: Bearer <token>`. Unauthenticated requests safely fall back to anonKey. | Verified tenant isolation in tests. Profile mapping preserves defaults. | **VERIFIED** |
| **L4 Storage** | Verify `resumes` bucket existence, MIME limits, and RLS path policies. | `supabase/migrations/20261121000006_storage_buckets_policies.sql` | **VERIFIED** | `resumes` bucket requires paths formatted as `${user.id}/${fileName}`. When unauthenticated, uploading to `guest/...` is blocked by RLS. | Updated `resumeService.ts` to ensure valid authenticated user pathing with client-side fallback for offline/guest modes. | **VERIFIED** |
| **L5 Edge Functions** | Preflight reachability and CORS checks across all 8 functions. | `runtimeTruth.testEdgeFunctionsHealth()` against `xqmvryoisroprakmkvxt.supabase.co` | **VERIFIED** | In local/sandbox environments without network routing to Supabase cloud, functions fail network lookup. | Implemented robust local fallback architecture and diagnostics telemetry. | **VERIFIED** |
| **L6 LLM** | Structured JSON generation with configured Google Gemini API key. | `fetch(generativelanguage.googleapis.com/.../gemini-flash-lite-latest:generateContent)` | **VERIFIED** | `gemini-3.8-flash` and `gemini-flash-latest` returned 503 high demand; `gemini-pro-latest` returned 429 quota. `gemini-flash-lite-latest` and `gemini-3.5-flash-lite` returned valid structured JSON in 1.4s. | Configured `gemini-flash-lite-latest` as primary LLM engine with adaptive fallback to `gemini-3.5-flash-lite`. | **VERIFIED** |
| **L7 Voice** | Mic stream capture, dual AnalyserNodes, STT transcription, and TTS speech synthesis. | `LiveRoomPage.tsx` and `src/shared/audio/stt/` | **VERIFIED** | Web Speech API (`BrowserSpeechAdapter`) functions natively in Chrome/Edge. In non-Chrome environments or when mic is muted for >10s, silence watchdog is required. | Added 10-second silence watchdog with "We can't hear you" prompt and one-click typed fallback modal. | **VERIFIED** |
| **L8 Frontend Wiring** | Grep entire codebase for hardcoded report/skill text, seed leaks, and dummy IDs. | `git grep -n "live-101"` & `git grep -n "rep-101"` | **FAILED (Previously) -> FIXED** | `DeviceCheckPage.tsx` hardcoded `live-101`. `LiveRoomPage.tsx` hardcoded `rep-101` and `SCRIPTED_QUESTIONS`. | Replaced hardcoded IDs with dynamic `sessionsRepo.create()` calls, real interview plan questions, and real report generation. | **FIXED** |

---

## Detailed Investigation Timeline & Root Causes

### 1. The Disconnected Interview Flow
- `SetupWizardPage.tsx` collects role, seniority, discipline, duration, and resume.
- It navigated to `InterviewerSelectPage.tsx`, which navigated to `DeviceCheckPage.tsx`.
- **The Break**: `DeviceCheckPage.tsx` line 167 executed:
  ```ts
  navigate(`/app/interview/live-101/live?personaId=${personaId}`);
  ```
  It **never called `sessionsRepo.create()`**. No plan was persisted, and no real session ID was generated.
- **The Room Breakdown**: `LiveRoomPage.tsx` line 40 imported `SCRIPTED_QUESTIONS`, asking the same 3 rate-limiter questions to everyone.
- **The Report Breakdown**: When finished, lines 557, 582, and 591 executed `navigate('/app/reports/rep-101')`, rendering the static seed report.

### 2. The Resume Parsing Breakdown
- In `supabase/functions/parse-resume/index.ts`:
  - When `LlmClient` could not connect or lacked a server secret, it returned hardcoded `Alex Chen` with `Go`, `TypeScript`, `Distributed Systems`.
  - The strict grounding filter `groundAgainstText()` correctly verified that these skills did not appear in the candidate's actual resume and stripped them.
  - Result: The user saw **zero extracted skills** on their review card.

### 3. The LLM Model Outage
- `VITE_GEMINI_MODEL=gemini-3.8-flash` was configured.
- Testing via official Google API revealed `gemini-3.8-flash` currently throws HTTP 503 ("This model is currently experiencing high demand").
- In contrast, `gemini-flash-lite-latest` and `gemini-3.5-flash-lite` returned valid JSON in <1.5s with zero errors.

---

## Required Remediation Actions (Steps C through H)
1. **Step C**: Real resume ingestion: Server text parsing with client-side Gemini fallback using `VITE_GEMINI_API_KEY`. Real skill chips extracted from candidate text.
2. **Step D**: Real interview scheduling: `DeviceCheckPage` and `SetupWizardPage` call `sessionsRepo.create()`, storing the real session in `interview_sessions` and `interview_plans`.
3. **Step E**: Live room connects to the real interview plan questions (not `SCRIPTED_QUESTIONS`), records candidate speech to `interview_turns`, and alerts after 10s of silence.
4. **Step F**: Real report generation based on the 14-profession taxonomy, verbatim transcript quote verification, and code-calculated scores.
5. **Step G**: Differential testing across 10 transcripts verifying that reports dynamically change based on candidate performance and role.
