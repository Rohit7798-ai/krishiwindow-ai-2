# KrishiWindow AI 2.0

**Avishkar 2026** — Multilingual, offline-first agricultural decision-support platform for Maharashtra farmers across three focus district–crop pairs:

- **Dhule** — Cotton (`cotton`)
- **Jalgaon** — Banana (`banana`)
- **Nashik** — Onion (`onion`)

Supports **Marathi (`mr`)**, **Hindi (`hi`)**, and **English (`en`)** with GPS/manual taluka onboarding, PWA offline caching, and voice/WhatsApp reach.

---

## Core Principles

1. **Deterministic core decides:** Crop stage progression, stage-based NPK fertilizer scaling (per acre / hectare / guntha / bigha), weather alert thresholds, net mandi pricing (modal price minus transport), and farm diary P&L are computed deterministically from verified YAML reference data and live/cached inputs.
2. **AI only perceives and explains:** Optional LLM/vision/voice services (`GEMINI_API_KEY`, `BHASHINI_API_KEY`) assist with image symptom extraction, voice ASR/TTS, and localized phrasing. Every AI-assisted path falls back cleanly to deterministic rule-based engines when keys are absent or offline.
3. **Trust Panel on every recommendation:** Every advisory panel displays a *"Why this?"* Trust Panel (`TrustPanel.tsx`) showing the data source, inputs used, and data freshness.
4. **No fabricated data:** Reference datasets (`data/*.yaml`, `data/crops/*.yaml`) are grounded in ICAR/MPKV agronomy, Open-Meteo weather, Agmarknet/eNAM mandi records, and official government scheme portals. Low-confidence disease scans trigger a KVK referral rather than guessing.

---

## Repository Structure

```text
.
├── apps/
│   ├── api/                  # FastAPI backend (Python 3.10+, managed with uv)
│   │   ├── app/
│   │   │   ├── main.py       # App entrypoint, CORS, Phase 1 routes
│   │   │   ├── core/         # YAML loaders & sanity validation
│   │   │   ├── engines/      # Deterministic & hybrid engines (farm_context, phase2, whatsapp)
│   │   │   ├── routers/      # phase2.py, phase3.py
│   │   │   ├── schemas/      # Pydantic request/response models
│   │   │   └── services/     # Open-Meteo weather, Bhashini/Gemini voice
│   │   ├── tests/            # Pytest suite
│   │   └── pyproject.toml
│   └── web/                  # Next.js 15 + React 19 + Tailwind CSS v4 frontend
│       ├── public/           # PWA service worker (sw.js) & manifest
│       └── src/
│           ├── app/          # App Router (page.tsx, layout.tsx, globals.css)
│           ├── components/   # FarmOnboarding, FarmDashboard, TrustPanel, Phase 2 & 3 panels
│           └── lib/          # TypeScript types & reference helpers
├── data/                     # Ground-truth YAML datasets
│   ├── districts.yaml        # Dhule, Jalgaon, Nashik talukas, coordinates & KVKs
│   ├── inputs.yaml           # Non-subsidized input categories & dealer benchmarks
│   ├── mandi_history.yaml    # 12-month seasonal mandi price profiles
│   ├── schemes.yaml          # Central & state schemes with mr/hi/en summaries
│   └── crops/                # cotton.yaml, banana.yaml, onion.yaml
└── supabase/
    └── migrations/
        └── 001_init.sql      # Postgres schema (farms, farm_diary_logs, scraped_cache, mandi_history, schemes)
```

---

## Local Setup & Run Commands

### 1. Backend (`apps/api`)

Requires Python `>=3.10` and [`uv`](https://docs.astral.sh/uv/).

```bash
cd apps/api
uv sync
```

Optional environment variables (see `apps/api/.env.example` when configured):

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Optional Gemini Vision/LLM for disease scan & voice fallback |
| `FIRECRAWL_API_KEY` | Optional live dealer input price scraping (with TTL cache & sanity bounds) |
| `BHASHINI_API_KEY` | Optional Bhashini ASR/TTS for Marathi/Hindi/English voice |
| `BHASHINI_ASR_URL` | Optional override for Bhashini inference pipeline URL |
| `WHATSAPP_VERIFY_TOKEN` | Webhook verification token (defaults to `krishiwindow-verify`) |
| `SUPABASE_URL` | Optional Supabase project URL for farm persistence |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional Supabase service role key |

Start the API server (runs on `http://localhost:8000` by default):

```bash
uv run uvicorn app.main:app --reload --port 8000
```

Run backend tests:

```bash
uv run pytest -v
```

### 2. Frontend (`apps/web`)

Requires Node.js (`>=20`) and `npm`.

```bash
cd apps/web
npm install
```

Optional environment variables (see `apps/web/.env.example` when configured):

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | Backend base URL (defaults to `http://localhost:8000`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Optional Supabase URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional Supabase anon key |

Start the development server (runs on `http://localhost:3000`):

```bash
npm run dev
```

Production build & verification:

```bash
npm run build
```

---

## API Endpoints Summary

All feature endpoints are prefixed with `/api/v1`.

### Phase 1 — Core Farm Context (`apps/api/app/main.py`)

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Service health check (`{"status": "ok", "service": "krishiwindow-api"}`) |
| `GET` | `/api/v1/reference/districts` | Supported districts (`dhule`, `jalgaon`, `nashik`), talukas, coordinates, and KVKs |
| `GET` | `/api/v1/reference/crops` | Supported crops (`cotton`, `banana`, `onion`) with localized names and duration |
| `POST` | `/api/v1/farm/context` | Builds complete farm context: location, normalized area, crop stage, Open-Meteo weather alerts, stage-based NPK fertilizer, mandi distances, and disease risks |

### Phase 2 — Advisory & Planning (`apps/api/app/routers/phase2.py`)

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/v1/disease/scan` | Crop disease diagnosis via Gemini Vision (if configured) + deterministic symptom fallback, ICAR/MPKV treatment steps, and KVK referral on low confidence |
| `GET` | `/api/v1/inputs/prices` | Compares non-subsidized input dealer prices by `district`, `area_acres`, optional `category`, and `lat`/`lon` |
| `GET` | `/api/v1/mandi/advisor` | Net mandi price (modal minus transport) and 12-month seasonal Sell / Hold / Partial-Sell advisor |
| `POST` | `/api/v1/diary/estimate` | Computes total cost, cost/acre, revenue, expected profit/acre, and cost breakdown by category |
| `GET` | `/api/v1/schemes` | Filters government schemes by `district` and `crop_id` with deadlines and `mr`/`hi`/`en` summaries |

### Phase 3 — Voice & WhatsApp Reach (`apps/api/app/routers/phase3.py`)

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/v1/whatsapp/webhook` | Meta WhatsApp webhook verification (`hub.mode`, `hub.verify_token`, `hub.challenge`) |
| `POST` | `/api/v1/whatsapp/webhook` | Receives Meta Cloud API or Twilio-style JSON WhatsApp messages and builds deterministic replies |
| `POST` | `/api/v1/whatsapp/simulate` | Simulates a WhatsApp conversation turn for a given `district`, `crop_id`, and `lang` |
| `POST` | `/api/v1/voice/transcribe` | Transcribes base64 audio (`mr`/`hi`/`en`) via Bhashini / Gemini with graceful fallback |
| `POST` | `/api/v1/voice/synthesize` | Synthesizes speech audio from text (`mr`/`hi`/`en`) via Bhashini TTS with graceful fallback |
