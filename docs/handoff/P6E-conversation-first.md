# P6E Architecture Hand-off: Conversation-First Interview Engine
**Date**: 2026-11-29  
**Engineer**: Staff Full-Stack / Conversational AI Specialist  
**Status**: Completed and Verified with 292 Passing Tests  

---

## 1. Principles & Paradigm Shift
- **The Brief Guides; The Conversation Leads**:
  Previous implementations (6C & 6D) suffered from a static question queue (`QUESTION_SEEDS`) passed into the prompt via `nextQuestionSeedText`. In Prompt 6E, the entire question bank and seed queue have been revoked (`ALLOW_LEGACY_BANK=false`).
- **Interview Brief**: Topics, depth ladders, and goals compiled once from the confirmed profile, role pack, seniority, and duration.
- **Coverage Tracker**: Rule-based tracking of thread states (`untouched`, `opened`, `explored`, `exhausted`, `skipped`, `complained`) with advisory `next_thread_hint`.
- **Dual-Phase Turn**:
  1. Deterministic pre-checks + fast turn analysis (structured JSON, low thinking).
  2. Conversational Brain formulated using collegial system prompt, active thread depth ladder, and verbatim anchors.
- **Strict Style Linter & Consistency Guard**:
  - Max 3 sentences, ~50 words.
  - Exactly 1 question mark.
  - Question sentence <25 words, no 3+ item enumeration.
  - Zero evaluative praise / verdicts (`congratulations`, `excellent`, `perfect`).
  - Zero defensive / judgmental phrases (`off-track`, `core fundamentals we need to evaluate`, `let's pivot away`).
  - Format variety across 12 distinct question patterns.

---

## 2. Core Modules & Locations

| Component | Path | Responsibility |
| :--- | :--- | :--- |
| **Interview Brief** | `src/shared/ai/interviewBrief.ts` | Builds dynamic threads (~60% projects, 25% skills, 10% role scenarios, 5% behavioral). Enforces role pack banned topics. |
| **Coverage Tracker** | `src/shared/ai/coverageTracker.ts` | Tracks live thread status, rolling summary of candidate claims, and advisory next-thread hint. |
| **Opening & Rapport** | `src/shared/ai/openingGenerator.ts` | Generates Turn 0 greeting from candidate's actual projects. Zero generic puzzles. |
| **System Prompt** | `src/shared/ai/promptTemplates.ts` | Warm, collegial colleague persona with 10 few-shot examples for pushback, pivots, thin answers, and meta-questions. |
| **Style Guard** | `src/shared/ai/styleGuard.ts` | Deterministic linter on word count, sentences, question marks, banned praise, and format variety. |
| **Relevance Loop** | `src/shared/ai/relevanceFeedbackLoop.ts` | Detects domain complaints and project requests; enforces Consistency Guard (apologize + immediate pivot). |
| **STT Deduplication** | `src/shared/audio/stt/speechDeduplication.ts` | Boundary overlap filter, word repetition collapse, and 2s duplicate submission guard. |
| **Pronunciation Map** | `src/shared/audio/ttsService.ts` | Normalizes technical terms (`LLM`, `RAG`, `PyTorch`, `F1`, `XGBoost`) for natural browser speech. |

---

## 3. Banned Lists & Thresholds

### A. Banned Defensive / Judgmental Phrases
The system linter rejects any turn containing:
- `that was off-track`
- `that response was a bit off-track`
- `that's not what i asked`
- `core fundamentals we need to evaluate`
- `let's pivot away`
- `since you'd rather`
- `you should know this`
- `as an engineer you must`
- `that is incorrect`

### B. Banned Inflated Praise Words
- `excellent`, `perfect`, `correct`, `congratulations`, `great answer`, `good answer`, `brilliant`, `outstanding`, `superb`, `flawless`, `exceptional`, `spot on`.

### C. Deterministic Role Banned Topics (AI/ML)
- `distributed rate limiting`
- `rate limiter`
- `caching topologies`
- `cache invalidation`
- `thundering herd`
- `database sharding`
- `sharding keys`
- `distributed lock`

---

## 4. How to Tune and Adjust

1. **Adding a New Question Format**:
   Add format name to `QuestionFormat` union in `src/shared/ai/styleGuard.ts` and add regex pattern in `classifyQuestionFormat()`.
2. **Adjusting Turn Length / Conciseness**:
   Modify `wordCount > 55` threshold in `lintInterviewerReply()` in `src/shared/ai/styleGuard.ts`.
3. **Adding a New Technical Pronunciation**:
   Add term to `PRONUNCIATION_MAP` in `src/shared/audio/ttsService.ts`.
