# Real-Time AI Voice Interview & Speech-to-Text Integration Guide

## 1. Architectural Structure

The real-time voice interview system separates live media transport from session control, transcript capture, and post-interview grading across four layers:

```text
┌────────────────────┐       SDP Offer / Answer        ┌────────────────────┐
│                    │ ──────────────────────────────► │                    │
│      Browser       │                                 │      Backend       │
│  (WebRTC + Audio)  │ ◄────────────────────────────── │  (Session & DB)    │
│                    │                                 │                    │
└─────────┬──────────┘                                 └─────────┬──────────┘
          │                                                      │
          │ 1. WebRTC Audio (Mic <-> AI Voice)                   │ 2. Sideband WebSocket
          ▼                                                      ▼    (session.update &
┌────────────────────┐                                 ┌────────────────────┐
│  OpenAI Realtime   │                                 │  OpenAI Realtime   │
│ WebRTC Endpoint    │ ◄─────── Linked by call_id ───► │ Sideband WSS       │
└────────────────────┘                                 └────────────────────┘
          │                                                      │
          │ 3. Mic Chunks (WSS)          4. Assistant Events     │
          ▼                                                      ▼
┌────────────────────┐                                 ┌────────────────────┐
│  Deepgram Live STT │ ──► User Transcript ──► Backend ──► Database (SQL/PG)│
└────────────────────┘                                 └────────────────────┘
```

### Layer Responsibilities

1. **Browser (WebRTC Media & Microphone Capture)**
   - Initializes an `RTCPeerConnection`, binds incoming remote audio tracks to an `<audio autoplay>` element, and captures microphone audio via `navigator.mediaDevices.getUserMedia({ audio: true })`.
   - Creates an SDP offer, sets it as `localDescription`, sends it to the backend session endpoint, and applies the returned SDP answer as `remoteDescription`.
2. **Backend (Session Negotiation, Sideband Control & Persistence)**
   - Forwards the SDP offer and Realtime session configuration to OpenAI's Realtime calls API, extracts `call_id` from the `Location` header, and returns the SDP answer to the client.
   - Opens a server-side WebSocket to the Realtime sideband endpoint using `call_id`, sends `session.update` with system instructions and candidate context, triggers `response.create`, and persists assistant messages in the database.
   - Provides an endpoint to store transcribed user utterances with timestamps.
3. **Speech-to-Text Layer (Browser WebSocket to Deepgram)**
   - Streams `MediaRecorder` audio chunks from the microphone stream over a WebSocket to Deepgram's live listen API and forwards non-empty transcripts to the backend.
4. **Evaluation Layer (Post-Interview Grading)**
   - Loads chronological user and assistant messages for the interview session and requests a structured score (0–10) and feedback from an LLM.

---

## 2. APIs & Endpoints

### External APIs

- **OpenAI Realtime WebRTC Call Creation**
  - **Endpoint:** `POST https://api.openai.com/v1/realtime/calls`
  - **Headers:** `Authorization: Bearer <OPENAI_API_KEY>`
  - **Body:** `multipart/form-data` with:
    - `sdp`: Client SDP offer string
    - `session`: JSON string with `type: "realtime"`, `model`, and `audio.output.voice`
  - **Response:** SDP answer text in body; session `call_id` at the end of the `Location` response header.
- **OpenAI Realtime Sideband WebSocket**
  - **Endpoint:** `wss://api.openai.com/v1/realtime?call_id=<callId>`
  - **Headers:** `Authorization: Bearer <OPENAI_API_KEY>`, `OpenAI-Beta: realtime=v1`
  - **Outbound Events:** `session.update` (instructions, modalities, voice), `response.create`
  - **Inbound Events:** `response.done` (extract text/transcript parts from `response.output[].content[]`)
- **Deepgram Live Transcription WebSocket**
  - **Endpoint:** `wss://api.deepgram.com/v1/listen?smart_format=true&interim_results=false`
  - **Auth / Subprotocol:** `["token", "<DEEPGRAM_API_KEY>"]`
  - **Outbound Payload:** Binary audio chunks from `MediaRecorder`
  - **Inbound Payload:** JSON containing `channel.alternatives[0].transcript`
- **Gemini Evaluation API (`@google/genai`)**
  - **Method:** `ai.models.generateContent`
  - **Input:** Chronological transcript (`USER` and `ASSISTANT` messages) and instructions to return JSON containing `score` (0–10) and `feedback`.

### Application Backend Endpoints

- `POST /api/v1/pre-interview` — Accepts candidate context input (e.g., GitHub URL), prepares context, creates an interview record, and returns `{ id }`.
- `POST /api/v1/session/:interviewId` — Receives SDP offer, creates the OpenAI Realtime call, starts the sideband WebSocket with candidate context, and returns the SDP answer.
- `POST /api/v1/session/:interviewId/user/response` — Receives `{ transcript }` from the browser and stores a `USER` message row.
- `GET /api/v1/result/:interviewId` — Retrieves ordered conversation messages, evaluates the interview if not yet completed, updates the record, and returns `{ status, score, feedback, transcript }`.

---

## 3. Prompt to Paste into Your Coding AI

```text
Keep my existing frontend routes, UI, and backend endpoints working, and integrate the real-time WebRTC voice AI and live speech-to-text pipeline:

1. Browser-to-OpenAI WebRTC Voice Connection:
   - On the interview page, create an RTCPeerConnection, attach incoming remote audio tracks to an <audio autoplay> element, and capture the user's mic via navigator.mediaDevices.getUserMedia({ audio: true }), adding audio tracks to the peer connection.
   - Create an SDP offer, set it as localDescription, and POST the SDP offer + session config (realtime model with voice output, e.g., "marin") to my backend session endpoint (POST /api/v1/session/:interviewId).
   - On the backend, forward the SDP offer and session config to https://api.openai.com/v1/realtime/calls using OPENAI_API_KEY, extract callId from the returned Location header, return the SDP answer to the client to set as remoteDescription, and initialize the server-side sideband WebSocket.

2. Backend Sideband WebSocket (System Prompt + Assistant Messages):
   - On the backend, open a WebSocket to wss://api.openai.com/v1/realtime?call_id=<callId> with Authorization: Bearer $OPENAI_API_KEY and OpenAI-Beta: realtime=v1.
   - On open, send a session.update event containing the interviewer system prompt and stored candidate context, then send response.create so the interviewer begins.
   - Listen for response.done events, extract assistant text/transcript parts cleanly and join them into a plain string (never saving "[object Object]"), and store ASSISTANT messages linked to interviewId.

3. Speech-to-Text for User Audio (Deepgram over WebSocket):
   - Open a browser WebSocket to wss://api.deepgram.com/v1/listen?smart_format=true&interim_results=false using the Deepgram token/key.
   - Attach a MediaRecorder to the user's microphone MediaStream, send non-empty audio chunks over the Deepgram WebSocket, extract channel.alternatives[0].transcript from incoming messages, and POST non-empty user transcripts to POST /api/v1/session/:interviewId/user/response with { transcript } so USER messages are saved with timestamps.

4. Cleanup & Post-Interview Evaluation:
   - Stop MediaRecorder and microphone tracks, close the Deepgram WebSocket and RTCPeerConnection when ending the interview or unmounting, and navigate to the results page so the backend can evaluate the ordered transcript and return score and feedback.

Adapt this cleanly to my existing files, routes, and database schema, add any required environment variables to .env.example, and include clear error logging for mic, WebRTC, WebSocket, and API failures.
```

---

## 4. Reference Code

### Backend: Sideband WebSocket (`src/sideband.ts`)

```ts
import WebSocket from "ws";
import { prisma } from "./db";

export function initSideband(
  callId: string,
  interviewId: string,
  candidateContext: string
) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing OPENAI_API_KEY");
  }

  const wsUrl = `wss://api.openai.com/v1/realtime?call_id=${encodeURIComponent(callId)}`;
  const ws = new WebSocket(wsUrl, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "OpenAI-Beta": "realtime=v1",
    },
  });

  ws.on("open", () => {
    const instructions = [
      "You are a technical interviewer conducting a structured live interview.",
      "Ask 3 to 4 targeted technical questions based on the candidate background below.",
      "Keep spoken responses concise and ask one question at a time.",
      `Candidate Context:\n${candidateContext}`,
    ].join("\n\n");

    ws.send(
      JSON.stringify({
        type: "session.update",
        session: {
          modalities: ["audio", "text"],
          instructions,
          voice: "marin",
        },
      })
    );

    ws.send(JSON.stringify({ type: "response.create" }));
  });

  ws.on("message", async (raw) => {
    try {
      const event = JSON.parse(raw.toString());
      if (event.type !== "response.done" || !Array.isArray(event.response?.output)) {
        return;
      }

      const chunks: string[] = [];
      for (const item of event.response.output) {
        if (!Array.isArray(item.content)) continue;
        for (const part of item.content) {
          if (typeof part.transcript === "string" && part.transcript.trim()) {
            chunks.push(part.transcript.trim());
          } else if (typeof part.text === "string" && part.text.trim()) {
            chunks.push(part.text.trim());
          }
        }
      }

      const message = chunks.join(" ").trim();
      if (message) {
        await prisma.conversation.create({
          data: {
            interviewId,
            role: "ASSISTANT",
            message,
          },
        });
      }
    } catch (error) {
      console.error("Sideband message error:", error);
    }
  });

  ws.on("error", (error) => {
    console.error("Sideband WebSocket error:", error);
  });

  return ws;
}
```

### Backend: Session & User Transcript Routes (`src/routes/session.ts`)

```ts
import { Router } from "express";
import { prisma } from "../db";
import { initSideband } from "../sideband";

export const sessionRouter = Router();

sessionRouter.post("/api/v1/session/:interviewId", async (req, res) => {
  const { interviewId } = req.params;
  const sdpOffer = typeof req.body === "string" ? req.body : req.body?.sdp;
  const openaiKey = process.env.OPENAI_API_KEY;

  if (!sdpOffer) {
    return res.status(400).send("Missing SDP offer");
  }
  if (!openaiKey) {
    return res.status(500).send("Missing OPENAI_API_KEY");
  }

  try {
    const interview = await prisma.interview.findFirst({
      where: { id: interviewId },
    });
    if (!interview) {
      return res.status(404).send("Interview not found");
    }

    await prisma.interview.update({
      where: { id: interviewId },
      data: { status: "IN_PROGRESS" },
    });

    const formData = new FormData();
    formData.set("sdp", sdpOffer);
    formData.set(
      "session",
      JSON.stringify({
        type: "realtime",
        model: "gpt-realtime",
        audio: {
          output: { voice: "marin" },
        },
      })
    );

    const rtcRes = await fetch("https://api.openai.com/v1/realtime/calls", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openaiKey}`,
      },
      body: formData,
    });

    if (!rtcRes.ok) {
      const errBody = await rtcRes.text();
      return res.status(rtcRes.status).send(errBody);
    }

    const answerSdp = await rtcRes.text();
    const location = rtcRes.headers.get("location") || "";
    const callId = location.split("/").pop() || "";

    if (callId) {
      initSideband(
        callId,
        interviewId,
        JSON.stringify(interview.githubMetadata, null, 2)
      );
    }

    res.setHeader("Content-Type", "application/sdp");
    return res.status(200).send(answerSdp);
  } catch (error) {
    console.error("Failed to create realtime session:", error);
    return res.status(500).send("Session initialization failed");
  }
});

sessionRouter.post(
  "/api/v1/session/:interviewId/user/response",
  async (req, res) => {
    const { interviewId } = req.params;
    const transcript = String(req.body?.transcript || "").trim();

    if (!transcript) {
      return res.status(400).json({ message: "Empty transcript" });
    }

    try {
      await prisma.conversation.create({
        data: {
          interviewId,
          role: "USER",
          message: transcript,
        },
      });
      return res.status(200).json({ ok: true });
    } catch (error) {
      console.error("Failed to persist user transcript:", error);
      return res.status(500).json({ message: "Failed to save transcript" });
    }
  }
);
```

### Backend: Post-Interview Evaluation (`src/evaluator.ts`)

```ts
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

export interface TurnRecord {
  role: "USER" | "ASSISTANT";
  message: string;
  createdAt: Date;
}

const scoreSchema = z.object({
  score: z.number().min(0).max(10),
  feedback: z.string(),
});

export async function evaluateInterview(turns: TurnRecord[]) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY");
  }

  const ai = new GoogleGenAI({ apiKey });
  const transcriptText = turns
    .map((t) => `[${t.createdAt.toISOString()}] ${t.role}: ${t.message}`)
    .join("\n");

  const prompt = [
    "Evaluate this technical interview transcript and return ONLY JSON:",
    '{"score": <number 0-10>, "feedback": "<concise evaluation and improvement points>"}',
    "Do not include markdown fences or extra commentary.",
    "",
    transcriptText || "No transcript available.",
  ].join("\n");

  const res = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
  });

  const cleaned = (res.text ?? "")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const parsed = JSON.parse(cleaned);
  return scoreSchema.parse({
    score: Math.round(Number(parsed.score)),
    feedback: String(parsed.feedback),
  });
}
```

### Frontend: WebRTC Voice + Deepgram STT Component (`src/components/VoiceInterviewSession.tsx`)

```tsx
import { useEffect, useRef, useState } from "react";
import axios from "axios";

interface VoiceInterviewSessionProps {
  interviewId: string;
  backendUrl: string;
  deepgramApiKey: string;
  onFinish: () => void;
}

export function VoiceInterviewSession({
  interviewId,
  backendUrl,
  deepgramApiKey,
  onFinish,
}: VoiceInterviewSessionProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const dgSocketRef = useRef<WebSocket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState("Starting voice interview...");

  useEffect(() => {
    let active = true;

    async function start() {
      try {
        const pc = new RTCPeerConnection();
        pcRef.current = pc;

        pc.ontrack = (event) => {
          if (audioRef.current && event.streams[0]) {
            audioRef.current.srcObject = event.streams[0];
          }
        };

        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;

        for (const track of stream.getAudioTracks()) {
          pc.addTrack(track, stream);
        }

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        const sdpResponse = await fetch(
          `${backendUrl}/api/v1/session/${interviewId}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/sdp" },
            body: offer.sdp,
          }
        );

        if (!sdpResponse.ok) {
          throw new Error(`Session endpoint returned ${sdpResponse.status}`);
        }

        const answerSdp = await sdpResponse.text();
        await pc.setRemoteDescription({ type: "answer", sdp: answerSdp });

        if (deepgramApiKey) {
          const socket = new WebSocket(
            "wss://api.deepgram.com/v1/listen?smart_format=true&interim_results=false",
            ["token", deepgramApiKey]
          );
          dgSocketRef.current = socket;

          socket.onopen = () => {
            const recorder = new MediaRecorder(stream);
            recorderRef.current = recorder;

            recorder.ondataavailable = (ev) => {
              if (ev.data.size > 0 && socket.readyState === WebSocket.OPEN) {
                socket.send(ev.data);
              }
            };

            recorder.start(1000);
          };

          socket.onmessage = async (event) => {
            try {
              const data = JSON.parse(event.data);
              const transcript =
                data?.channel?.alternatives?.[0]?.transcript?.trim();
              if (transcript) {
                await axios.post(
                  `${backendUrl}/api/v1/session/${interviewId}/user/response`,
                  { transcript }
                );
              }
            } catch (err) {
              console.error("Error handling STT message:", err);
            }
          };
        }

        setStatus("Connected — speak to answer the interviewer.");
      } catch (err) {
        console.error("Voice setup failed:", err);
        setStatus("Connection failed. Verify microphone permissions and API keys.");
      }
    }

    start();

    return () => {
      active = false;
      recorderRef.current?.stop();
      dgSocketRef.current?.close();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      pcRef.current?.close();
    };
  }, [interviewId, backendUrl, deepgramApiKey]);

  const handleEnd = () => {
    recorderRef.current?.stop();
    dgSocketRef.current?.close();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    pcRef.current?.close();
    onFinish();
  };

  return (
    <div className="space-y-4">
      <audio ref={audioRef} autoPlay />
      <p className="text-sm">{status}</p>
      <button
        type="button"
        onClick={handleEnd}
        className="px-4 py-2 rounded bg-red-600 text-white"
      >
        End Interview
      </button>
    </div>
  );
}
```