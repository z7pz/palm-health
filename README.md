# Palm Health — MVP

AI-powered palm tree health monitoring for date palm orchards in Iraq. The system analyzes drone/camera images via Google's Gemini API, lets agricultural engineers review the AI diagnoses, and tracks tree health over time.

> **Status:** Phase 1 of 5 complete (project scaffolding + database). Backend and dashboard arrive in later phases. See `CLAUDE.md` for the full plan.

## Repository layout

```
tal3/
├── apps/
│   ├── api/                # Hono backend (Phase 3)
│   └── web/                # Next.js dashboard (Phase 4)
├── packages/
│   ├── shared/             # Shared types + AI provider abstraction (Phase 2)
│   └── database/           # Prisma schema, client, seed
├── package.json            # workspace root
├── pnpm-workspace.yaml
├── turbo.json
├── tsconfig.base.json
└── .env.example
```

## Prerequisites

- **Node.js** ≥ 20 (LTS)
- **pnpm** ≥ 9 — install with `npm install -g pnpm`
- **PostgreSQL** ≥ 14, running locally (or any reachable instance)

## Setup

```bash
# 1. Install dependencies
pnpm install

# 2. Copy env template and fill in DATABASE_URL + GEMINI_API_KEY
cp .env.example .env

# 3. Generate the Prisma client
pnpm db:generate

# 4. Create the schema in your database
pnpm db:migrate

# 5. Seed sample data (admin, engineer, owner, 1 orchard, 5 trees)
pnpm db:seed
```

## Seed credentials

| Role     | Email             | Password   |
| -------- | ----------------- | ---------- |
| Admin    | admin@palm.iq     | admin123   |
| Engineer | engineer@palm.iq  | eng123     |
| Owner    | owner@palm.iq     | owner123   |

Seed also creates orchard **"بستان النور"** (Karbala) with 5 sample trees (`A-001` through `A-005`) at GPS points scattered around the orchard center.

## Development

```bash
pnpm dev          # runs all apps via Turbo (api + web)
pnpm typecheck    # type-check every package
pnpm lint         # lint every package
pnpm format       # prettier --write
pnpm db:studio    # open Prisma Studio
```

## Testing the AI provider (Phase 2)

After filling `GEMINI_API_KEY` in `.env`:

```bash
pnpm test:ai path/to/sample-palm.jpg
pnpm test:ai path/to/sample-palm.jpg --raw   # also dumps the full Gemini response
```

The script resizes the image with Sharp, sends it to Gemini with the bilingual system instruction and a `responseSchema`, validates the JSON with Zod, and prints the structured diagnosis (disease code, confidence, severity, urgency, Arabic recommendation).

## Environment variables

See `.env.example` for the full list. Required:

- `DATABASE_URL` — Postgres connection string
- `GEMINI_API_KEY` — Google Gemini API key (used in Phase 2+)
- `GEMINI_MODEL` — model identifier, default `gemini-2.5-pro`
- `JWT_SECRET` — auth signing secret (used in Phase 3+)

## Phase plan

1. ✅ **Project setup** — monorepo, TS, lint, Prisma, seed
2. ✅ **AI abstraction layer** — Gemini provider, system instruction, response schema, Zod validation
3. ⏳ **Backend API** — Hono routes, auth, image upload + analysis
4. ⏳ **Dashboard** — Next.js + shadcn/ui, RTL/Arabic, Leaflet map, review queue
5. ⏳ **Polish** — logging, error handling, deployment guide
