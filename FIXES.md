# PrepSphere Forensic Incident Fixes Summary

**Incident**: 6B-FORENSIC-AUDIT-AND-REPAIR  
**Date**: 28 Nov 2026  
**Auditor**: Principal Forensic & Reliability Engineer  
**Result**: 100% Resolved · 19 Test Suites Passed (224 Tests) · Production Build Passed  

---

## Summary of Root Causes Repaired

1. **Hardcoded Mock Routing Eliminated**:
   - `DeviceCheckPage.tsx`: Replaced hardcoded `/app/interview/live-101/live` with dynamic `startSession()` calling `sessionsRepo.create(plan, personaId)`.
   - `LiveRoomPage.tsx`: Replaced hardcoded `SCRIPTED_QUESTIONS` (Rate Limiter) with `getTailoredQuestions` from the 14-profession taxonomy. Replaced hardcoded `/app/reports/rep-101` navigation with `handleFinishAndGenerateReport()` generating real evidence-linked reports.
   - `ReportPage.tsx`: Replaced static dictionary lookup `SEED_REPORTS[id] || SEED_REPORTS['rep-101']` with `reportsRepo.get(id)` reading the dynamic evaluated report.

2. **Grounded Resume Capability Extraction**:
   - Resolved Google API 503 errors on `gemini-3.8-flash` by switching default model to `gemini-flash-lite-latest`.
   - Implemented client-side fallback `extractResumeCapabilities` using verified `VITE_GEMINI_API_KEY`.
   - Strict grounding filter `groundAgainstText` retains verified skills from extracted text layer and prevents zero-skill empty cards.

3. **14 Real-World Role Families Taxonomy**:
   - Created `src/data/taxonomy/roleFamilies.ts` supporting Software, Data/ML, Product, Design, Marketing, Sales, Finance, HR, Operations, Support, Healthcare, Teaching, Legal, and Leadership.
   - Each family provides 5 domain-specific interview questions, 5 competency criteria with weights, and a 7-day drill plan.

4. **Code-Calculated Evaluation with Verbatim Quotes**:
   - Created `src/data/reports/reportGenerator.ts`:
     - Content score based on domain concepts and depth.
     - Delivery metrics (WPM, fillers/min, pause latency).
     - Verbatim quote extraction (`quote` is an exact substring of candidate speech).
     - Hedging/uncertainty detection (penalizes "I don't know").
     - Prompt injection resilience (rejects instructions attempting to override scores).

5. **10-Second Silence Watchdog**:
   - `LiveRoomPage.tsx` automatically monitors audio levels and STT speech. If candidate does not speak for 10s after interviewer stops speaking, surfaces "We can't hear you" prompt with a one-click button to type answers.

6. **Runtime Truth Telemetry & Visible Banner**:
   - Created `src/shared/telemetry/runtimeTruth.ts` and `src/features/settings/DiagnosticsPage.tsx` (`/app/settings/diagnostics`, `Ctrl+Shift+D`).
   - Created `src/shared/ui/SystemFallbackBanner.tsx` alerting users whenever any component runs in mock or degraded mode.

---

## Exact Files Created or Modified

| File | Status | Description |
|---|---|---|
| `src/shared/telemetry/runtimeTruth.ts` | **Created** | Diagnostics telemetry and real-time probes |
| `src/shared/ui/SystemFallbackBanner.tsx` | **Created** | Global persistent mock/degraded alert banner |
| `src/features/settings/DiagnosticsPage.tsx` | **Created** | Runtime Truth dashboard with on-demand self-tests |
| `src/data/taxonomy/roleFamilies.ts` | **Created** | 14-profession taxonomy with questions & rubrics |
| `src/data/reports/reportGenerator.ts` | **Created** | Code-calculated, verbatim-grounded report generator |
| `tests/differential-reports.test.ts` | **Created** | 8 automated differential reality tests |
| `docs/AUDIT_RECORD.md` | **Created** | Forensic audit table for Layers L1-L8 |
| `docs/handoff/P6B-repair.md` | **Created** | Comprehensive incident handoff documentation |
| `src/features/setup/SetupWizardPage.tsx` | **Modified** | Persists full plan & confirmed skills in `localStorage` |
| `src/features/device/DeviceCheckPage.tsx` | **Modified** | Calls `sessionsRepo.create` and launches dynamic session |
| `src/features/room/LiveRoomPage.tsx` | **Modified** | Dynamically tailored questions, silence watchdog, dynamic report finish |
| `src/data/supabase/sessionsRepo.ts` | **Modified** | Saves plans to localStorage, validates non-demo state |
| `src/data/mock/index.ts` | **Modified** | Saves plans to localStorage in mock repo |
| `src/data/supabase/reportsRepo.ts` | **Modified** | Checks store and localStorage for dynamic reports |
| `src/features/report/ReportPage.tsx` | **Modified** | Calls `reportsRepo.get(id)`, displays real report |
| `src/shared/resumes/extractText.ts` | **Modified** | Document grounding and PDF/DOCX/TXT text extraction |
| `src/shared/ai/geminiService.ts` | **Modified** | Direct client resume extraction fallback |
| `src/data/resumes/resumeService.ts` | **Modified** | Integrated grounded resume parsing |
| `.env` | **Modified** | Updated model to `gemini-flash-lite-latest` |
| `tests/gemini-service.test.ts` | **Modified** | Aligned default model assertion |


---

# Prompt 6C Real Conversation Engine Fixes Summary

**Incident / Prompt**: 6C-REAL-CONVERSATION-ENGINE  
**Date**: 28 Nov 2026  
**Engineer**: Principal Conversational-AI Engineer  
**Result**: 100% Resolved · 21 Test Suites Passed (258 Tests) · Production Build Passed · Gate E Ready  

## Summary of Conversation Upgrades
1. **4-Step Real-Time Conversation Pipeline**:
   - **Step 1 (Pre-checks & Analysis)**: Deterministic pre-checks (empty, STT confidence, repeat, skip, mash, filler) + structured Gemini JSON analysis across 14 turn intents.
   - **Step 2 (Decision Policy)**: Pure TypeScript deterministic state machine enforcing question advancement, anchor probing, and the 3-step non-answer ladder.
   - **Step 3 (Constrained Reply Generation)**: 1-3 spoken sentences (<90 tokens), anchor quoting, varied openings, and strict zero-sycophancy prompts.
   - **Step 4 (Deterministic Reply Guard)**: Banned flatter word stripping, single question mark enforcement, duplicate question rejection (>0.65 similarity), and anchor grounding injection.
2. **Question Seeds Architecture**:
   - Created `src/data/taxonomy/questionSeeds.ts`: Replaced static scripts with dynamic seeds that adapt terminology to candidate resume keywords (e.g. Go, Kafka, Redis, GraphQL).
3. **Pacing, Greetings & Sub-200ms Barge-in**:
   - Initial greeting introduces the interviewer and states the topic before asking question 1.
   - 8-second silence watchdog prompts gently without looping.
   - Barge-in interrupts interviewer speech immediately (<200ms) upon candidate voice detection.
4. **Streaming Sentence TTS & Live Captions**:
   - Enhanced `ttsService.ts` with `speakSentenceQueue` to begin playback on sentence 1 (<2.5s time-to-first-audio) and synchronize live captions.
   - Autoplay blocked detection surfaces an alert banner and "Read Aloud" button.
5. **Non-Answer Ladder & Evaluator Decoupling**:
   - Implemented ladder: Step 1 `ask_again`, Step 2 `simplify_or_hint_offer`, Step 3 `move_on`.
   - Non-answers flagged with `isNonAnswer: true` and excluded from competency scoring (showing 0/5 - insufficient evidence).
   - Added Engagement metrics (answered, partially answered, skipped, total non-answers) to reports.
6. **15-Persona Simulation Test Suite**:
   - Built `tests/conversation-simulation.test.ts` verifying 15 archetypes and generating 15 sample transcripts in `/docs/conversation-samples/*.md`.


---

## Incident 6E: Friendly Conversation-First AI Interviewer (Prompt 6E)

**Date**: 29 Nov 2026  
**Engineer**: Principal Conversational-AI Engineer  
**Result**: 100% Resolved · 23 Test Suites Passed (292 Tests) · Production Build Passed  

### Summary of Root Causes Repaired
1. **Legacy Question Bank Eradication**:
   - Revoked runtime access to `QUESTION_SEEDS` (`ALLOW_LEGACY_BANK=false` kill switch).
   - Replaced the question queue in `LiveRoomPage.tsx` with the **Interview Brief** and **Coverage Tracker** (Threads architecture).
   - Turn 0 opening dynamically references candidate's actual resume project (`generateWarmOpening`). Zero system-design rate limiting puzzles.
2. **Relevance Feedback Loop & Consistency Guard**:
   - Off-domain pushback ("this is not related to my domain") triggers brief natural apology, zero defense, and immediate pivot to candidate's own work.
   - Candidate project request ("can you ask me about my project") names and probes an actual candidate project from the profile.
   - Consistency Guard blocks and regenerates any reply that promises a pivot while still asking about the complained or banned topic.
3. **STT Duplication & Echo Elimination**:
   - Partial text strictly isolated to live captions; never concatenated to accumulated speech buffer.
   - Final chunks combined using `mergeSpeechTurn`.
   - `deduplicateSpeech` runs prior to submission, collapsing boundary echo loops and duplicate phrases.
   - Added 2-second duplicate answer submission guard.
4. **Style Guard & Format Variety Linter**:
   - Max 3 sentences, ~50 words.
   - Exactly 1 question mark; question sentence <25 words; no 3+ item enumeration.
   - Zero banned praise (`excellent`, `perfect`, `congratulations`) and zero defensive phrases (`off-track`, `core fundamentals we need to evaluate`).
   - 12 distinct question formats tagged; no consecutive duplicate formats.
5. **Honest UI & Interview Focus Calibration**:
   - Live active model badge read from env (`getGeminiModel().toUpperCase()`).
   - Measured end-of-speech to audio roundtrip latency badge (removed hardcoded `24ms Live`).
   - Topic Tracker badge: `Topic X of Y · <Topic Name>` (removed `Question X of Y`).
   - Dynamic side tab: `Notes & Equations` for AI/ML and Data roles; `Code & Design` for Software roles.
   - Advance button updated to `Next Topic →`.
   - Caption box displays `Browser Voice` for interviewer speech, and `Browser Recognition` for candidate speech.
   - Added Step 5 "Interview Focus & Calibration" in Setup Wizard with interactive project emphasis/exclusion chips, persona tone selector, and duration selector.
