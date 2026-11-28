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
