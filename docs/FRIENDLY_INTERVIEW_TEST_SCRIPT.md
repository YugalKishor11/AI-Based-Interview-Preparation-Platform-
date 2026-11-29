# Manual Test Script: Prompt 6E Friendly Conversation-First Interviewer
**URL**: [http://localhost:5173/setup](http://localhost:5173/setup)  
**Target Role**: Staff AI / Machine Learning Engineer  
**Resume Fixture**: `tests/fixtures/resumes/01_aiml_staff_researcher.txt`  

---

### Step 1: Upload Resume & Check Detected Profile
- **Action**: Go to `/setup`, select AI / Machine Learning role, and upload or paste `tests/fixtures/resumes/01_aiml_staff_researcher.txt`.
- **Expected**: "Confirm Your Profile Grounding" card shows:
  - Extracted projects: *UltraLLM 70B Distributed Pre-training*, *Direct Preference Optimization Alignment Engine*, *Speculative Decoding Inference Accelerator*.
  - Detected Role Family: `AI / Machine Learning`.

### Step 2: Calibrate Interview Focus (Step 5)
- **Action**: Proceed to Step 5: "Interview Focus & Calibration".
- **Expected**:
  - Interactive project chips: click *UltraLLM 70B* to toggle "★ Focus".
  - Persona Tone selector: choose **Friendly** or **Challenging**.
  - Duration selector: 15m, 30m, or 45m.
  - Consent toggle checked. Click **Select Virtual Interviewer**.

### Step 3: Enter Live Room & Verify Honest Header Telemetry
- **Action**: Complete device check and enter the live room (`/room/:sessionId`).
- **Expected**:
  - Model badge displays: active env model in uppercase (e.g. `GEMINI-FLASH-LITE-LATEST`).
  - Latency badge displays: `Ready` (or real measured roundtrip latency like `320ms`). The hardcoded `"24ms Live"` label is gone.
  - Topic Tracker displays: `Topic 1 of 8 · UltraLLM 70B Distributed Pre-training`.
  - Right tab label displays: `Notes & Equations` (NOT generic `Code & Design`).
  - Advance button displays: `Next Topic →` (NOT `Next Problem →`).

### Step 4: Turn 0 Warm Opening & Rapport
- **Action**: Listen to the AI's opening greeting.
- **Expected**:
  - Introduces virtual AI interviewer by name (e.g. *Aanya*).
  - One warm line of small talk.
  - References the candidate's actual resume project: *"I read through your resume and noticed your work on UltraLLM 70B Distributed Pre-training. To get us started, could you walk me through what you built and your part in it?"*
  - Zero generic rate limiting or caching puzzles.

### Step 5: Answer with Technical Depth
- **Candidate Says**: *"We scaled pre-training across 2,048 H100 GPUs using Megatron-LM 3D parallelism and mixed precision."*
- **Expected AI Reaction**:
  - Quotes verbatim anchor: *"2,048 H100 GPUs"* or *"3D parallelism"*.
  - Asks a concise probing question about memory bottlenecks, checkpoint saving, or pipeline bubbles.
  - Zero sycophancy or inflated praise (`congratulations`, `great answer`).

### Step 6: Test Off-Domain Pushback
- **Candidate Says**: *"this is not related to my domain"*
- **Expected AI Reaction**:
  - Apologizes briefly and naturally: *"Fair enough, that one wasn't a good fit for your background, sorry about that."*
  - Does NOT argue or defend itself (*"core fundamentals we need to evaluate"* is forbidden).
  - Immediately redirects to another project from the resume: *"Let's talk about your work on Direct Preference Optimization. What was the core problem you were solving?"*

### Step 7: Test "Ask About My Project" Request
- **Candidate Says**: *"can you ask me about my project"*
- **Expected AI Reaction**:
  - Warmly acknowledges: *"Sure! Your work on Speculative Decoding Inference Accelerator caught my eye. Can you walk me through how you architected it?"*
  - Does NOT repeat caching or generic system design.

### Step 8: Test Vague / Weak Answer
- **Candidate Says**: *"it is done by testing"*
- **Expected AI Reaction**:
  - Neutrally probes metrics: *"Okay, testing is a good start. In Speculative Decoding, how did you actually benchmark speedup and latency?"*
  - Does NOT scold or say *"that response was a bit off-track"*.

### Step 9: Test Speech Deduplication & Captions
- **Candidate Action**: Speak a full sentence naturally into the mic.
- **Expected**:
  - Caption box shows `"Browser Voice"` when AI speaks, and `"Browser Recognition"` when candidate speaks.
  - Transcript does NOT contain doubled sentences (`"text text"`).

### Step 10: Advance Topic & Wrap Up
- **Action**: Click `Next Topic →`.
- **Expected**:
  - Transitions naturally to the next advisory thread without loading any legacy bank.
  - Report generates with project defense evidence and honest metrics.
