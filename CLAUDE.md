# Palm Tree Health Monitoring System - MVP

## Project Overview

I'm building an AI-powered palm tree health monitoring system for large date palm orchards in Iraq. The system analyzes drone/camera images of palm trees to detect diseases, count trees, and generate health reports per tree across seasons.

This is the **MVP (Minimum Viable Product)** - we're using Gemini API (Google) for image analysis now, and will fine-tune our own model later. The architecture must be designed so the AI provider can be swapped easily in the future.

## Target Users

- **Orchard owners** (large farms with 1,000+ palm trees)
- **Agricultural engineers** (review AI diagnoses and approve them)
- **Admins** (manage orchards, users, and system settings)

## Core Features (MVP Scope)

### 1. Tree Management
- Register individual palm trees with GPS coordinates
- Each tree has a unique ID, location, planting date, variety, and health history
- Group trees into orchards (each orchard belongs to an owner)

### 2. Image Upload & Analysis
- Upload drone/camera images (single or batch)
- Each image is linked to a specific tree (via GPS or manual selection)
- Send image to Gemini API for disease detection
- Store the AI diagnosis in a **structured format** (JSON)

### 3. Disease Detection (via Gemini API)
Detect these diseases initially:
- Dubas bug (دوباس النخيل)
- Palm stem borer (حفار ساق النخيل)
- Red palm weevil (سوسة النخيل الحمراء)
- Iron deficiency (نقص الحديد)
- Potassium deficiency (نقص البوتاسيوم)
- Bayoud disease (مرض الوجام)
- Healthy (سليمة)

For each diagnosis, capture:
- Disease name (English and Arabic)
- Confidence score (0-100)
- Severity level (1-5)
- Affected area description
- Recommended treatment
- Urgency (low/medium/high/critical)

### 4. Engineer Review Workflow
- Engineer sees a queue of AI diagnoses pending review
- Engineer can: confirm, correct, or reject the diagnosis
- All corrections are saved separately (this becomes our future training data!)

### 5. Dashboard
- **Orchard overview:** Total trees, healthy %, infected %, pending reviews
- **Tree detail page:** Full health history, all images, diagnoses timeline
- **Disease distribution:** Charts showing which diseases are most common
- **Map view:** Visual map of the orchard with color-coded trees by health status
- **Seasonal reports:** Health summary per season per orchard

## Tech Stack (Required)

### Backend
- **Language:** TypeScript
- **Runtime:** Node.js (latest LTS)
- **Framework:** Hono (modern, fast, type-safe)
- **Database:** PostgreSQL
- **ORM:** Prisma
- **Image Storage:** Local filesystem for MVP (with abstraction layer for S3/R2 later)
- **AI Provider:** Google Gemini API (use the official `@google/genai` SDK)
- **AI Model:** `gemini-2.5-pro` (default; can swap to `gemini-2.5-flash` for cost)
- **Image Processing:** Sharp (for resizing/optimization before sending to Gemini)
- **Validation:** Zod
- **Authentication:** JWT-based simple auth (for MVP)

### Frontend (Dashboard)
- **Framework:** Next.js 14+ (App Router)
- **Styling:** Tailwind CSS
- **UI Components:** shadcn/ui
- **Charts:** Recharts
- **Maps:** Leaflet (with OpenStreetMap, free)
- **State Management:** React Query (TanStack Query) for server state
- **Forms:** React Hook Form + Zod

### DevOps
- **Package Manager:** pnpm
- **Monorepo Structure:** Turborepo (apps/api, apps/web, packages/shared)
- **Linting:** ESLint + Prettier
- **TypeScript:** Strict mode enabled

## Critical Design Principles

### 1. AI Provider Abstraction (VERY IMPORTANT)
Create an abstraction layer so we can swap Gemini API for our own model later without rewriting the codebase:

```typescript
// packages/shared/src/ai/types.ts
interface DiseaseDetectionProvider {
  analyzeImage(imageBuffer: Buffer, context?: AnalysisContext): Promise<DiagnosisResult>;
}

// Implementations:
// - GeminiProvider (now)
// - CustomModelProvider (future)
```

### 2. Structured Data Output
The Gemini API must return **strictly structured JSON** that matches our database schema. Use `responseMimeType: 'application/json'` plus a `responseSchema` to enforce the shape natively. Validate every response with Zod before saving (defense in depth).

### 3. Save Everything for Future Training
Every image, every AI diagnosis, every engineer correction must be stored. This data is gold for training our future custom model. Design the database schema with this in mind (track AI prediction vs engineer's final verdict separately).

### 4. Multilingual Support
Disease names, recommendations, and UI must support both Arabic and English. Use a simple i18n setup. The dashboard primary language is Arabic (RTL).

## Database Schema (Initial Design)

Create these tables (using Prisma):

```prisma
model User {
  id        String   @id @default(cuid())
  email     String   @unique
  name      String
  role      Role     // OWNER, ENGINEER, ADMIN
  password  String
  createdAt DateTime @default(now())
  orchards  Orchard[]
  reviews   Diagnosis[]
}

model Orchard {
  id          String   @id @default(cuid())
  name        String
  location    String   // city/area
  latitude    Float
  longitude   Float
  totalArea   Float?   // in dunums
  ownerId     String
  owner       User     @relation(fields: [ownerId], references: [id])
  trees       Tree[]
  createdAt   DateTime @default(now())
}

model Tree {
  id            String      @id @default(cuid())
  treeNumber    String      // human-readable ID (e.g., "A-001")
  orchardId     String
  orchard       Orchard     @relation(fields: [orchardId], references: [id])
  latitude      Float
  longitude     Float
  variety       String?     // e.g., "Khastawi", "Zahdi", "Barhi"
  plantingDate  DateTime?
  status        TreeStatus  @default(HEALTHY)
  images        Image[]
  diagnoses     Diagnosis[]
  createdAt     DateTime    @default(now())
}

model Image {
  id          String      @id @default(cuid())
  treeId      String
  tree        Tree        @relation(fields: [treeId], references: [id])
  filePath    String
  fileSize    Int
  capturedAt  DateTime
  uploadedAt  DateTime    @default(now())
  source      ImageSource // DRONE, CAMERA, PHONE
  metadata    Json?       // EXIF data, GPS, altitude, etc.
  diagnoses   Diagnosis[]
}

model Diagnosis {
  id                  String           @id @default(cuid())
  imageId             String
  image               Image            @relation(fields: [imageId], references: [id])
  treeId              String
  tree                Tree             @relation(fields: [treeId], references: [id])
  
  // AI Prediction
  aiProvider          String           // "claude-sonnet-4", "custom-v1", etc.
  aiDiseaseCode       String           // enum-like code: "DUBAS_BUG", "HEALTHY", etc.
  aiConfidence        Float            // 0-100
  aiSeverity          Int              // 1-5
  aiRecommendation    String
  aiUrgency           Urgency
  aiRawResponse       Json             // full response for debugging
  
  // Engineer Review
  reviewStatus        ReviewStatus     @default(PENDING)
  reviewedBy          String?
  reviewer            User?            @relation(fields: [reviewedBy], references: [id])
  reviewedAt          DateTime?
  finalDiseaseCode    String?          // engineer's final verdict
  finalSeverity       Int?
  engineerNotes       String?
  
  createdAt           DateTime         @default(now())
}

enum Role {
  OWNER
  ENGINEER
  ADMIN
}

enum TreeStatus {
  HEALTHY
  INFECTED
  CRITICAL
  UNDER_TREATMENT
  DEAD
}

enum ImageSource {
  DRONE
  CAMERA
  PHONE
}

enum Urgency {
  LOW
  MEDIUM
  HIGH
  CRITICAL
}

enum ReviewStatus {
  PENDING
  CONFIRMED
  CORRECTED
  REJECTED
}
```

## Gemini API Integration Details

Use this approach for calling Gemini:

1. Resize image to max ~1024x1024 using Sharp (Gemini accepts larger but this keeps tokens down)
2. Send the image as inline base64 in a `parts` array (use the Files API only for very large images)
3. Pass a detailed Arabic+English system instruction via `systemInstruction`
4. Force JSON output via `generationConfig.responseMimeType: 'application/json'` plus a `responseSchema` matching our diagnosis shape
5. Parse and validate response with Zod (catches drift even when responseSchema is set)
6. Save raw response in `aiRawResponse` for debugging

The system instruction should:
- Position Gemini as an expert agricultural engineer specialized in Iraqi date palms
- List all possible disease codes
- Require structured JSON output (enforced both by `responseSchema` and the prompt)
- Handle the "I'm not sure" case gracefully (return `HEALTHY` or low confidence rather than hallucinating)

Store the model identifier (e.g. `"gemini-2.5-pro"`) in `Diagnosis.aiProvider` so we can track which model produced which prediction across versions.

## Project Structure

```
palm-health/
├── apps/
│   ├── api/                 # Hono backend
│   │   ├── src/
│   │   │   ├── routes/
│   │   │   ├── services/
│   │   │   ├── middleware/
│   │   │   └── index.ts
│   │   └── package.json
│   └── web/                 # Next.js dashboard
│       ├── app/
│       ├── components/
│       └── package.json
├── packages/
│   ├── shared/              # Shared types, AI abstraction, utils
│   │   └── src/
│   │       ├── ai/          # AI provider abstraction
│   │       ├── types/
│   │       └── utils/
│   └── database/            # Prisma schema and client
│       └── prisma/
├── package.json
├── turbo.json
├── pnpm-workspace.yaml
└── README.md
```

## Implementation Plan (Execute in Order)

Please implement this in **phases**, and **stop after each phase** so I can review:

### Phase 1: Project Setup
- Initialize the monorepo with Turborepo + pnpm
- Set up TypeScript config (strict mode)
- Set up ESLint + Prettier
- Create the folder structure
- Initialize Prisma with PostgreSQL
- Create the database schema (from above)
- Add seed data (1 admin, 1 engineer, 1 owner, 1 orchard, 5 sample trees)

### Phase 2: AI Abstraction Layer
- Create `packages/shared/src/ai/` with:
  - `types.ts` - all interfaces
  - `gemini-provider.ts` - Gemini implementation
  - `prompts.ts` - the system instruction for disease detection
  - `schema.ts` - the `responseSchema` for structured output
  - `index.ts` - factory function to get provider
- Write the system prompt carefully (in both Arabic + English)
- Add Zod schemas for validating AI responses
- Write a small CLI test script to test with a sample image

### Phase 3: Backend API
- Set up Hono with proper middleware (CORS, auth, error handling)
- Implement endpoints:
  - `POST /auth/login`
  - `GET /orchards` and `GET /orchards/:id`
  - `POST /orchards` (admin only)
  - `GET /trees?orchardId=...`
  - `POST /trees` (register a new tree)
  - `POST /images/upload` (upload + analyze with AI)
  - `GET /diagnoses?status=PENDING` (for engineer review queue)
  - `POST /diagnoses/:id/review` (engineer reviews)
  - `GET /dashboard/stats?orchardId=...`
- Implement file upload with multer/formidable
- Save uploaded images to `./uploads/` for now (with abstraction)

### Phase 4: Dashboard (Frontend)
- Set up Next.js 14 with App Router + Tailwind + shadcn/ui
- Configure RTL support and Arabic as default
- Implement pages:
  - `/login`
  - `/dashboard` - main overview with stats cards + charts
  - `/orchards` - list of orchards
  - `/orchards/[id]` - orchard detail with map view (Leaflet)
  - `/trees/[id]` - tree detail with health timeline
  - `/upload` - upload images and see AI analysis
  - `/review` - engineer review queue
  - `/review/[id]` - review a specific diagnosis
- Use React Query for all API calls
- Make it look clean and professional (use shadcn/ui components properly)

### Phase 5: Polish & Documentation
- Add a comprehensive README.md
- Add `.env.example` with all required environment variables
- Add basic error handling and loading states everywhere
- Add logging (use Pino)
- Write a quick deployment guide

## Things to Keep in Mind

- **Code quality matters:** Use proper TypeScript types everywhere. No `any`. Validate all inputs with Zod.
- **Comments in English** for code, but UI strings in Arabic.
- **Don't over-engineer** for MVP. Skip caching, skip queues, skip complex features. Simple and working > complex and broken.
- **Mobile responsive** dashboard, but desktop-first design.
- **Security basics:** Hash passwords with bcrypt, use environment variables for secrets, validate file uploads.

## What I'll Provide

- Gemini API key (I'll add it to `.env`)
- Sample images for testing
- Logo and branding (later)

## What I Want From You (Claude Code)

1. **Start with Phase 1** and ask for confirmation before moving to Phase 2
2. After each phase, give me a brief summary of what was done and how to test it
3. If you encounter ambiguity, **ask before assuming**
4. Suggest improvements but don't add features I didn't request
5. Keep the code clean, typed, and well-organized

Let's begin with **Phase 1**. Show me the plan first, then start executing.