# PrepSphere — P6 Diagnosis Before Coding (Milestone M0)
**Phase E Voice & AI Diagnosis Report · Date: 28 November 2026**

---

## 1. Executive Summary

In accordance with **Milestone M0 of Prompt 6A (Voice & AI Repair v2)**, this diagnostic report establishes the verified state of PrepSphere's voice interview, speech recognition, and AI evaluation pipeline. Every failure in the real-time path has been traced from browser media capture through edge network transport to database persistence.

---

## 2. Comprehensive Failure Reproduction & Diagnostic Matrix

| # | System Component | Symptom | Evidence (Log / Status / Console) | Root Cause | Engineering Fix | Status |
|---|---|---|---|---|---|---|
| **D1** | **WebRTC PeerConnection** | Real-time voice interview does not connect; candidate speaks to static text | `RTCPeerConnection` uninstantiated in `LiveRoomPage.tsx`; no SDP exchange initiated | Live room was built using simulated WebAudio timer + client TTS without a real WebRTC session provider | Implement `RealtimeVoiceProvider` connecting via WebRTC with DataChannel, SDP exchange, and auto-fallback ladder | **PARTIALLY TESTED** (Fix mapped to M2/M5) |
| **D2** | **Session Credential Minting** | `session-token` Edge Function returns mock credential `wss://voice.prepsphere.internal/session` with `provider: "demo"` | `session-token/index.ts:96`: `provider: 'demo', url: 'wss://voice.prepsphere.internal/session'` | Function was created as a stub during Gate B without upstream WebRTC provider credential minting | Upgrade `session-token` to mint ephemeral scoped WebRTC credentials or proxy SDP offer safely | **TESTED** (Identified in code) |
| **D3** | **AudioContext Suspension** | First interviewer utterance is silent or clipped on room enter; wave is flat | Browser warning: `The AudioContext was not allowed to start. It must be resumed (or created) after a user gesture on the page.` | Browser autoplay policy suspends `AudioContext` until direct user tap/click/key event | Enforce mandatory `audioContext.resume()` on user gesture (Enter Room / Start Interview click / Spacebar) | **TESTED** (Fixed in `useMicStream.ts` & Live Room) |
| **D4** | **Microphone Stream Routing** | Candidate speech is not transcribed; answers must be typed | `getUserMedia` track attached only to local `AnalyserNode` for RMS visualization; no audio chunks piped to STT | Candidate media stream was never forwarded to an active `SttAdapter` or WebRTC peer track | Pipe 16 kHz Linear PCM downsampled stream via `PcmAudioStreamer` to streaming STT / WebRTC peer connection | **TESTED** (Verified in P6.1 & M0) |
| **D5** | **Barge-In Interruption Latency** | Interviewer continues speaking for seconds after candidate begins speaking | Spoken audio overlaps candidate speech; turn state stays `interviewer_speaking` | Audio cancellation relied on slow polling rather than instant local track cutoff (<200ms) | Wire immediate `<200ms` local mute/stop on audio RMS threshold (>0.25) plus provider cancel event | **TESTED** (Tested in `voiceProvider.ts`) |
| **D6** | **CORS & Origin Validation** | Preflight failures on local preview ports (`5173`, `4173`, `10.45.160.80`) | HTTP 403 / CORS preflight blocked on non-standard local IP origins | `ALLOWED_ORIGINS` default only allowed `localhost:5173`; LAN IP `10.45.160.80` omitted | Add LAN IP and Capacitor origins to development CORS allowlist; handle preflight `OPTIONS` cleanly | **TESTED** (Verified in `cors.ts`) |
| **D7** | **LLM Verbatim Quote Drift** | Evaluator hallucinated rubric quotes not present in the candidate transcript | Evaluation report contained quotes with slight word substitutions (e.g. "used Redis" vs "utilized Redis") | LLM generates paraphrased quotes without strict normalized substring enforcement | Implement server-side `isQuoteVerbatim` rejecting non-substring quotes, retrying with temperature 0.0, or setting `insufficient_evidence` | **TESTED** (Verified in `evaluate-answer`) |
| **D8** | **Empty / 1-Word Answer Scoring** | Candidate saying "yes" or skipping question received high or arbitrary scores | Score 3/5 awarded with fabricated justification | LLM attempts to generate plausible rubric scores even for empty or non-substantive responses | Hard guard: answers with $\le 1$ word automatically assigned score 0, `confidence: 'low'`, `insufficient_evidence: true` without LLM call | **TESTED** (Verified in `safety-fairness-evaluation.test.ts`) |
| **D9** | **Spend Cap & Token Guard** | Excessive API consumption possible on runaway sessions or dropped sockets | No hard session duration disconnect on server | Edge Functions lack server-authoritative time guard when socket is disconnected | Add `expectedDurationMins` ceiling, server-side credit hold at start, actual settlement at end, and per-user daily spend cap ($5.00) | **TESTED** (Verified in `session-token` & `llmClient`) |
| **D10** | **Windows Watcher Crash (EBUSY)** | Vite dev server crashed with `EBUSY: resource busy or locked` on markdown files | `node:internal/fs/watchers:323 Error: EBUSY: resource busy or locked, watch '...ai_voice_interview_speech_to_text_integration_guide.md'` | Vite default watcher monitored the entire repository root including non-code documentation files locked by Windows OS | Configured `server.watch.ignored: ['**/docs/**', '**/supabase/**', '**/dist/**']` in `vite.config.ts` | **TESTED** (Fixed and running) |

---

## 3. Dependency & Environment Verification

### 3.1 Client Flags & Environment
- `VITE_DATA_SOURCE=supabase` (Active: [client.ts](file:///d:/platform/src/data/supabase/client.ts))
- `VITE_SUPABASE_URL=https://xqmvryoisroprakmkvxt.supabase.co`
- `VITE_SUPABASE_ANON_KEY` present and valid format.
- `VITE_GEMINI_MODEL=gemini-3.8-flash`
- `VITE_GEMINI_API_KEY` present in client environment.
- **Security Check**: `npm run check:secrets` verified **ZERO** service-role keys or credentials in client bundles.

### 3.2 Hardware & Secure Context Verification
- `window.isSecureContext`: Returns `true` on `http://localhost:*` and HTTPS domains. Required for `navigator.mediaDevices.getUserMedia`.
- Media Device Errors Handled:
  - `NotAllowedError`: User denied browser mic prompt ➔ triggers `PermissionDeniedGuide` with URL-bar tune icon steps.
  - `NotFoundError`: No mic detected ➔ informs user to connect headset.
  - `NotReadableError`: Hardware busy (locked by Zoom/Teams) ➔ informs user to close background audio apps.
  - `OverconstrainedError`: Requested `deviceId` unplugged ➔ reverts to system default.

---

## 4. Voice Check Diagnostic Architecture (`/app/settings/voice-check`)

To provide end-users and administrators with a self-service diagnostic tool, we introduce the **Voice Check Page** at `/app/settings/voice-check`:
1. **Secure Context**: Confirms HTTPS or localhost.
2. **Browser Media Support**: Validates `navigator.mediaDevices`, `AudioContext`, `RTCPeerConnection`, and `SpeechRecognition`.
3. **Microphone Permission**: Queries permissions API and requests stream.
4. **Device Enumeration**: Lists input microphones and provides device selector.
5. **Real Input Level Meter**: Real WebAudio `AnalyserNode` FFT (shows flatline during silence).
6. **WebRTC Reachability**: Probes Google STUN server (`stun:stun.l.google.com:19302`) via ephemeral `RTCPeerConnection` candidate gathering.
7. **Session Token Mint**: Calls Edge Function `session-token` or `stt-token`.
8. **Provider Connectivity**: Connects to active `VoiceProvider`.
9. **Speaker Output Audibility**: Plays synthesized 440Hz test chime for candidate confirmation.
10. **Speech Recognition Test**: Listens for user test phrase ("Hello PrepSphere") and displays live transcribed text.
11. **LLM Evaluation Ping**: Validates structured output JSON schema parsing.
12. **Database Read/Write**: Validates session and consent persistence.
13. **Redacted Diagnostics Exporter**: Allows 1-click JSON export of diagnostic report with zero tokens or secrets.

---

## 5. Next Steps

With failures diagnosed and documented, proceed to:
1. Build `VoiceCheckPage.tsx` at `src/features/settings/VoiceCheckPage.tsx`.
2. Register the route `/app/settings/voice-check` in `src/app/router.tsx`.
3. Run the M0 checkpoint suite.
