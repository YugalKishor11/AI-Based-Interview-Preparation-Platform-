# PrepSphere — Prompt 6C Forensic Diagnosis Report

**Date**: 28 Nov 2026  
**Investigator**: Principal Conversational AI Engineer  
**Scope**: Turn execution loop, intent analysis, reply generation, decision policy, TTS pipeline, and evaluator integration.

---

## 1. Executive Summary & Problem Diagnosis

The owner reported that speech-to-text works, but the interview is not a conversation:
1. The AI only asks pre-written questions one after another, never responding to what the candidate actually said.
2. The AI does not talk naturally, failing to react, clarify, or adapt to the candidate's actual statements.
3. Random, meaningless input or gibberish is accepted as a real answer, moves the interview forward, and is sometimes met with sycophantic praise ("Great explanation").

Our forensic investigation traced the turn loop from microphone transcript to the next interviewer response and uncovered the root causes:
- The turn loop bypassed LLM reasoning for conversational replies, falling back to a simplistic deterministic template in `localTurnEngine` (`LiveRoomPage.tsx:122-212`).
- There was **zero intent analysis or answer-validity gating**. A candidate saying `"asdf asdf asdf"` with >30 words triggered `wordCount > 30`, producing `"Great explanation. Let us move to the next topic: [Question 2]"`.
- No verbatim anchors or candidate claims were extracted or retained in conversation state.
- Hardcoded praise was baked into fallback templates.
- Audio synthesis did not stream sentence-by-sentence, and errors in the turn loop failed silently without notifying the user.

---

## 2. Hypothesis Verification & Proof Table

| Hypothesis | Status | Exact File & Line Proof | Root Cause Evidence |
|---|---|---|---|
| **H1: Turn loop advances on any non-empty input without model call** | **CONFIRMED** | `LiveRoomPage.tsx:166-190` | In `localTurnEngine`, if `wordCount > 30` or `followupsUsed >= 1`, it executes `nextPos = currentPos + 1` unconditionally, advancing the question without evaluating answer validity or relevance. |
| **H2: No LLM called per turn; replies come from templates** | **CONFIRMED** | `LiveRoomPage.tsx:170, 175, 189, 195` | `localTurnEngine` returns hardcoded strings (`"Great explanation. Let us move to the next topic: ..."`, `"Understood. Could you elaborate on how you measure success..."`). Zero LLM inference was executed in the local path. |
| **H3: No answer-validity gate (gibberish, empty, off-topic, repeated words)** | **CONFIRMED** | `LiveRoomPage.tsx:179` & `next-turn/index.ts:175` | The only check was `cleanAnswer.split(/\s+/).length <= 1`. Strings like `"blah blah blah"` or `"I don't know"` with >1 word bypassed the check completely and were treated as legitimate technical answers. |
| **H4: Praise / "great answer" text is hardcoded** | **CONFIRMED** | `LiveRoomPage.tsx:189` | `"Great explanation. Let us move to the next topic: ${questionsList[candidateNextPos].text}"` was hardcoded into the fallback progression engine. |
| **H5: Evaluator receives non-answers as answers** | **CONFIRMED** | `reportGenerator.ts:133-145` & `generate-report/index.ts:101` | Candidate turns were aggregated wholesale. While minimal answers (<20 words) received lower scores, gibberish or rambling text (>45 words) was granted higher scores (4.4/5) purely based on word count. |
| **H6: Conversation state (claims, anchors) not stored or passed** | **CONFIRMED** | `contracts/index.ts:285` & `LiveRoomPage.tsx:188` | `resumable_state` tracked only `turn_seq`, `position`, `asked_question_ids`, `asked_texts_normalized`. It did not track candidate claims, verbatim anchors, covered topics, or non-answer counts. |
| **H7: AI voice output (TTS) missing or silent** | **PARTIALLY REFUTED / VERIFIED** | `LiveRoomPage.tsx:416-436` & `ttsService.ts` | TTS spoke using browser `speechSynthesis`, but was executed as a monolithic block rather than streamed sentence-by-sentence. In non-Chrome browsers or on autoplay blocks, audio failed silently without a "Read Aloud" fallback button. |
| **H8: LLM call fails silently and falls back to scripted question** | **CONFIRMED** | `LiveRoomPage.tsx:113-119` | When `fetch(url)` to remote `/functions/v1/next-turn` failed (because edge functions were not deployed remotely), it caught the error with `console.warn` and silently activated `localTurnEngine` with no user banner. |

---

## 3. End-to-End Log of a Faulty Turn

```json
{
  "sessionId": "s-1732812400000",
  "turnSeq": 1,
  "questionAsked": "Design a high-throughput, multi-tenant distributed rate limiter supporting 500,000 req/sec across global regions.",
  "candidateInput": "banana potato asdf asdf random text repeated over and over banana potato asdf asdf random text repeated over and over banana potato asdf asdf random text repeated over and over",
  "wordCount": 33,
  "actualAnalysis": "NONE (Bypassed)",
  "chosenAction": "next_question",
  "generatedSpokenText": "Great explanation. Let us move to the next topic: How do you mitigate clock skew and synchronized time windows across geographically dispersed nodes without heavy two-phase locking?",
  "bug": "System praised gibberish as 'Great explanation' and advanced to question 2 without probing or validating."
}
```

---

## 4. Remediation Plan (Milestones C1 to C10)

1. **C1 The Conversation Contract**:
   - Build dual-pipeline `converse` engine: Server Edge Function (`supabase/functions/converse/index.ts`) with identical client fallback (`src/shared/ai/conversationEngine.ts`) powered by Google Gemini API (`gemini-flash-lite-latest`).
   - Step 1: Pre-checks + structured Turn Analysis (intent, quality, relevance, anchors, claims, gaps, confidence).
   - Step 2: Deterministic Decision Policy (handles all intents, non-answer ladder, max 2 follow-ups).
   - Step 3: Natural Reply Generation (max 3 sentences, varied openings, persona tone, anchor inclusion).
   - Step 4: Deterministic Reply Guard (banned praise phrases, anti-sycophancy, one-question rule, grounding check).
2. **C2 Conversation State**:
   - Store phase, question seed ID, follow_ups_used, asked_questions, covered_topics, candidate_claims, non_answer_count, running_summary, recent_openings, and latency metrics in `resumable_state`.
3. **C3 Dynamic Question Seeds**:
   - Convert static questions into dynamic seeds with intent, signals, and follow-up angles, phrased adaptively using candidate's confirmed resume skills.
4. **C4 Pacing & First Impressions**:
   - Human greeting stating virtual AI persona, natural pause detection, low STT confidence handling ("I may have misheard..."), and sub-200ms barge-in.
5. **C5 Streaming Sentence TTS & Audio Sync**:
   - Chunk replies by sentence, stream speech, synchronize captions sentence-by-sentence, cancel audio queue on barge-in, and provide a visible "Read Aloud" retry on audio failure.
6. **C6 Non-Answer Ladder & Sycophancy Elimination**:
   - Eliminate all sycophantic strings. Non-answers are flagged and excluded from score evaluation.
7. **C7 Safety & Performance**:
   - Anti-sycophancy prompts, prompt injection defense, target Turn Analysis < 800ms.
8. **C8 15-Persona Simulation Suite**:
   - Test against 15 candidate profiles with automated assertions and saved transcripts in `/docs/conversation-samples/`.
9. **C9 & C10 Verification & Handoff**:
   - Manual test script (`CONVERSATION_TEST_SCRIPT.md`), conversation handoff documentation (`P6C-conversation.md`), and final audit report.
