# PrepSphere: Resume-Grounded Interview Test Script (Prompt 6D)

This test script validates the complete resume-grounded conversational interview experience on PrepSphere, verifying that all 7 live-screen anomalies reported in Prompt 6D are resolved.

---

## Prerequisites
- Node.js environment configured (`npm.cmd run dev` running on `http://localhost:5173`)
- Microphone enabled in Google Chrome or Microsoft Edge
- `VITE_GEMINI_API_KEY` configured in `.env` (or Gemini API Key entered in Settings)

---

## Test Scenario 1: AI/ML Resume Upload & Grounding Confirmation

1. Open `http://localhost:5173/setup` in your browser.
2. Step 1 (Discipline): Select **System Design** or **Resume & Project Defense**. Click **Next**.
3. Step 2 (Role & Seniority): Select **Machine Learning Infrastructure Engineer** (or Staff level). Click **Next**.
4. Step 3 (Format): Select 15 minutes, 5 questions, English. Click **Next**.
5. Step 4 (Resume Upload):
   - Click browse and upload `tests/fixtures/resumes/01_aiml_staff_researcher.txt` (or copy/paste its contents into **Paste Resume Text Directly**).
   - **Verification Check 1**: Confirm that the **Confirm Your Profile Grounding** card appears:
     - Calibrated Track displays: `Artificial Intelligence & Machine Learning`
     - Grounding Confidence badge displays: `95% Grounded` (or similar high percentage)
     - Detected Sub-Specializations show: `DISTRIBUTED TRAINING`, `LLMS`, `RAG`, etc.
     - Detected Projects show:
       - `UltraLLM 70B Distributed Pre-training`
       - Verbatim evidence quote preview: `❝ Architected 70B parameter dense transformer pre-training across 256 H100 GPUs using FSDP ZeRO-3 and FlashAttention-2, achieving 420 TFLOPS per accelerator. ❞`
     - Verified Grounded Skills show chips: `PyTorch`, `FSDP`, `FlashAttention`, `LoRA`, etc.
6. Click **Next: Review & Confirm**, accept practice consent, and launch the Live Interview Room.

---

## Test Scenario 2: Live Room Header Badges & Role-Aware Tabs

1. Look at the top status bar:
   - **Verification Check 2A (Honest Badges)**:
     - Model badge displays: `GEMINI-FLASH-LITE-LATEST` (or configured env model). The hardcoded fake label `"Gemini 3.8 Flash Live"` is completely gone.
     - Speech engine badge displays: `Browser Recognition` (or `Deepgram Nova-3` if active).
     - Latency badge displays: `Ready` or real measured roundtrip in milliseconds (e.g. `312ms`). The hardcoded `"24ms Live"` label is completely gone.
2. Look at the right-side stage tabs:
   - **Verification Check 2B (Role-Aware Tabs)**:
     - The second tab displays **Notes & Equations** (automatically calibrated for AI/ML candidates, instead of software-engineering `"Code & Design"`).

---

## Test Scenario 3: Grounded Greeting & Question 1

1. Listen to Turn 0 audio and read the question card:
   - **Verification Check 3A (Grounded Greeting)**:
     - The interviewer explicitly introduces the session by citing the candidate's actual resume project:
       `"Hello! I am Priya Sharma, your interviewer today. I reviewed your technical background, especially your work on 'UltraLLM 70B Distributed Pre-training'..."`
   - **Verification Check 3B (Grounded Question 1)**:
     - The question card displays:
       - Question text probing the architecture of `UltraLLM 70B Distributed Pre-training` with `FSDP` and `FlashAttention`.
       - Grounding badge underneath: `[From your resume: UltraLLM 70B Distributed Pre-training]`.
       - **Banned Topic Guard**: Question 1 is NOT distributed rate limiting or multi-region database sharding!

---

## Test Scenario 4: Topic Pivot Request & Consistency Verification

1. Click **Start Speaking** (or press Space) and speak:
   > *"Can we do any other new question related to Artificial Intelligence and machine learning?"*
2. Click **Finish Answering**.
   - **Verification Check 4A (STT Deduplication)**:
     - The candidate transcript box displays exact words once: `"Can we do any other new question related to Artificial Intelligence and machine learning"`.
     - No duplication or stutter like `"Can we do any other new question ... can we do any other new question ..."` appears.
   - **Verification Check 4B (Natural Pivot Acknowledgement)**:
     - The AI replies naturally: `"Understood, let's pivot to Machine Learning: ..."` (or similar warm confirmation).
   - **Verification Check 4C (No Contradiction / No Caching)**:
     - The next question introduced is a genuine AI/ML scenario (e.g. LLM fine-tuning, loss formulation, or RAG architecture).
     - The interviewer DOES NOT ask another backend caching or database replication question.

---

## Test Scenario 5: Non-Judgmental Rephrasing on Brief Answer

1. For the new question, answer briefly:
   > *"It is done by testing."*
2. Click **Finish Answering**.
   - **Verification Check 5A (STT Deduplication)**:
     - Candidate transcript shows: `"it is done by testing"`.
     - No duplication like `"it is done by testing it is done by testing"`.
   - **Verification Check 5B (Non-Judgmental Probing)**:
     - The AI interviewer replies neutrally:
       `"Thanks for that initial perspective. When testing that layer, what specific failure modes or metrics would you watch for to isolate bottlenecks?"`
     - The AI **NEVER** says: `"That response was a bit off-track"`.
     - The AI **DOES NOT** repeat the entire question prompt for a 3rd time.

---

## Test Scenario 6: Final Evaluation & Report Grounding

1. Complete the remaining questions or click **End Interview**.
2. Wait 3 seconds for report generation.
3. Review the generated performance report:
   - **Verification Check 6**:
     - Evaluation dimensions reflect AI/ML competencies (`Problem Formulation`, `Model Architecture`, `Training Dynamics`, etc.).
     - Questions feedback explicitly highlights project defense and cites verbatim quotes from candidate answers.
     - Tone is constructive, objective, and evidence-grounded.

---

## Test Scenario 7: Thin Resume Fallback Mode (D9)

1. Return to `http://localhost:5173/setup`.
2. Upload `tests/fixtures/resumes/11_thin_empty_resume.txt` (1 sentence).
3. Observe Step 4:
   - Profile card indicates **Role Pack Mode**.
   - Questions in the live room are calibrated domain competencies from the role pack, with zero silent demo fallbacks.
