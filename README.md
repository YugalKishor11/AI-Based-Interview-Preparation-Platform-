# PrepSphere — AI Voice Interview Practice & Intelligence Platform

PrepSphere is an ultra-realistic, low-latency AI interview simulation platform designed to build interview mastery under real cognitive load. It features virtual interviewer personas, real-time WebAudio processing, speech recognition, live transcript captions, and code-calculated, evidence-linked performance evaluations.

---

## Key Features

- **Virtual AI Interviewers**: Select from 4 calibrated interviewer personas with distinct probing styles and voices (Supportive, Balanced, Challenging).
- **14 Profession Taxonomies**: Real-world interview questions and competency rubrics across Software Engineering, Data/ML, Product Management, UI/UX Design, Marketing, Sales, Finance, HR, Operations, Customer Success, Healthcare/Nursing, Education, Legal, and Leadership.
- **Physical Audio Metering & STT**: Real WebAudio `AnalyserNode` frequency spectrum visualization, Web Speech API speech-to-text with dual-stream recognition, and a 10-second silence watchdog with one-click typed fallback.
- **Grounded Resume Capability Extraction**: Extracts clean text layers from PDF, DOCX, and TXT resumes, grounded with Google Gemini API to extract verified candidate skill chips.
- **Evidence-Linked Reports**: Code-calculated dimension scoring (0 to 5) and overall score (0 to 100) grounded in verbatim transcript quotes, delivery metrics (WPM, fillers/min, pause duration), and a personalized 7-Day Drill Plan.
- **Runtime Truth & Diagnostics**: Press `Ctrl + Shift + D` or visit `/app/settings/diagnostics` to view active providers, connection latencies, and real-time backend health probes. Persistent alert banners notify users whenever any system runs in demo mode.

---

## Quick Start

### 1. Prerequisites
- Node.js 18+ (tested on Node v20/v24)
- Google Chrome or Microsoft Edge (for full Web Speech API and audio support)

### 2. Environment Configuration
Copy `.env.example` to `.env`:

```env
# Data Source: mock or supabase
VITE_DATA_SOURCE=supabase

# Supabase Backend & Authentication
VITE_SUPABASE_URL=https://xqmvryoisroprakmkvxt.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_4GAB7IsL8n6xn95fB6SG7Q_32ytiFZj

# Google Gemini API
VITE_GEMINI_API_KEY=your_gemini_api_key
VITE_GEMINI_MODEL=gemini-flash-lite-latest

# Dev Tools visibility
VITE_SHOW_DEV=true
```

### 3. Installation & Development

```bash
# Install dependencies
npm install

# Start local development server
npm run dev
```

Visit `http://localhost:5173` in your browser.

---

## Testing & Quality Gates

```bash
# Typecheck entire codebase (0 errors)
npm run typecheck

# Run all 19 test suites (224 unit & integration tests)
npx vitest run

# Run differential reality tests across 5 professions
npx vitest run tests/differential-reports.test.ts

# Production Build
npm run build
```

---

## Keyboard Shortcuts

- `Ctrl + Shift + D`: Open Runtime Truth Diagnostic Panel (`/app/settings/diagnostics`).
- `Spacebar`: Hold to speak during live interview room; release to submit answer.

---

## License & Security
All candidate audio analysis and speech transcripts are processed strictly under user-granted versioned consents. No candidate audio is retained without explicit opt-in.
