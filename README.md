# JobJog

<div align="center">

> **An AI-powered campus placement & ATS platform built with React, Express, PostgreSQL, Redis, BullMQ, and Socket.IO**

</div>

---

## What is JobJog?

Most college placement portals are just static forms and spreadsheets.

When a student uploads a PDF resume, they should not have to wait for PDF text extraction and Gemini AI parsing to finish before getting a response from the server. And when a recruiter posts a job description, the system should extract skills once and score hundreds of candidates deterministically in milliseconds — without burning LLM tokens on every page load.

**JobJog** is my full-stack implementation of a modern campus placement platform and ATS. Students upload resumes asynchronously via signed Cloudinary uploads + BullMQ workers, explore deterministic skill-match scores, and chat in real time with recruiters once shortlisted.

---

## Live Preview

| Landing Portal | Auth & Role Onboarding | Student Dashboard |
| :---: | :---: | :---: |
| ![JobJog Landing](screenshots/landing.png) | ![JobJog Auth](screenshots/auth.png) | ![JobJog Student Dashboard](screenshots/student-dashboard.png) |

- **Frontend (Vercel):** [jobjog-frontend.vercel.app](https://jobjog-frontend.vercel.app)
- **Backend API (Render):** [jobjog.onrender.com/api/health](https://jobjog.onrender.com/api/health)

---

## Architecture

```
                        ┌────────────────────────────────────┐
   Browser (React) ───▶ │   Express 5 API + Socket.IO :5000  │
        │               │  (JWT / OAuth / RBAC / Rate Limit) │
        │               └────────┬─────────────────┬─────────┘
        │                        │                 │
        ▼                        ▼                 ▼
  Cloudinary CDN          PostgreSQL (Neon)   Redis (Upstash)
  (Direct PDF Upload)     (Prisma ORM)        ├── Job Feed Cache
                                              ├── OAuth Codes
                                              └── BullMQ (resume-parser)
                                                       │
                                                       ▼
                                              Gemini 3.1 Flash Lite
                                              (Structured JSON Extract)
```

```mermaid
flowchart LR
    Student([Student Browser]) -->|1. Request signed token| API["Express 5 API"]
    Student -->|2. Upload PDF directly| CLD[(Cloudinary Raw CDN)]
    Student -->|3. POST /api/student/resume| API
    API -->|202 Accepted + enqueue| Q[(BullMQ resume-parser)]
    Q -->|Verify metadata & parse| Worker[Resume Worker]
    Worker -->|Extract skills| AI[Google Gemini]
    Worker -->|Save profile| DB[(PostgreSQL)]
    Worker -->|Emit resume:parsed| WS[Socket.IO Server]
    WS -->|Live refresh| Student
```

**Async where it's slow. Deterministic where it needs to be fast.**

**Why BullMQ + Redis for resume parsing?**
Downloading a PDF from Cloudinary, extracting text, and calling Gemini takes several seconds. Offloading that work to a BullMQ worker lets `POST /api/student/resume` return `202 Accepted` immediately while the worker processes the file in the background and notifies the dashboard via Socket.IO (`resume:parsed`).

**Why deterministic matching instead of calling Gemini per student-job pair?**
Calling an LLM for every `(student, job)` pair is slow, expensive, and non-deterministic. Instead, Gemini extracts structured skills **once** when a resume is uploaded or a job is posted, and the in-memory matcher computes scores deterministically (`70%` skills, `15%` CGPA, `15%` experience) in milliseconds.

**Why direct-to-Cloudinary uploads with HMAC tokens?**
Uploading PDFs directly from the browser keeps binary file traffic off the Node.js server. To prevent users from submitting arbitrary URLs, the server issues a short-lived HMAC-signed `uploadToken` and the worker verifies Cloudinary's authoritative metadata (`resource_type === 'raw'`, `publicId`, and `<= 5 MB`) before parsing.

---

## Features

| Feature | Description |
|---|---|
| Three role portals | Dedicated dashboards for **Students**, **Recruiters**, and **Placement Admins** with RBAC |
| Auth & Google OAuth 2.0 | Email/password JWT auth + Google SSO with role onboarding (`/auth/setup`) |
| Signed direct PDF upload | Browser uploads directly to Cloudinary using server-signed parameters and HMAC `uploadToken` |
| Async resume parsing | BullMQ worker extracts PDF text, calls Gemini with schema-locked JSON, and emits `resume:parsed` |
| Deterministic job matching | Instant scoring (`70%` skills, `15%` CGPA, `15%` experience) with skill-gap breakdown & search/sort |
| Redis job feed cache | Caches active job postings in Redis and invalidates on job creation, update, or deletion |
| Real-time 1-on-1 chat | Shortlisting opens a private Socket.IO conversation with room authorization & presence tracking |
| Optimistic chat UI | `tempId` reconciliation prevents duplicate messages across HTTP responses and Socket.IO broadcasts |
| Notifications & emails | Real-time in-app notification bell with Web Audio chime + optional Nodemailer confirmation emails |
| Recruiter ATS & CSV export | Ranked applicant review, hiring analytics, and one-click CSV export for filtered candidates |
| CI/CD pipeline | GitHub Actions workflow running Prisma generate, TypeScript builds, and unit tests on every push |

---

## Tech Stack

| Layer | Technology | Why This Choice |
|---|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4 | Fast SPA build with Zustand state management and role-based lazy routes |
| Backend | Node.js 24, Express 5, TypeScript | Clean REST + middleware pipeline with Helmet, CORS, and split rate limiters |
| Database | PostgreSQL (Neon) + Prisma ORM | Relational integrity for users, jobs, applications, conversations, and messages |
| Cache & Queue | Redis (Upstash) + BullMQ | Shared broker for job feed caching, OAuth one-time codes, and async resume jobs |
| Real-Time | Socket.IO | Authenticated WebSocket rooms for chat, typing indicators, and scoped presence |
| AI & Storage | Google Gemini + Cloudinary | Schema-locked skill extraction + direct browser PDF storage |

---

## Project Structure

```
JobJog/
├── .github/workflows/
│   └── ci.yml                  # GitHub Actions CI (backend & frontend builds + tests)
├── screenshots/                # Live deployment screenshots
├── backend/
│   ├── prisma/                 # Prisma schema and PostgreSQL migrations
│   ├── src/
│   │   ├── config/             # Prisma, Redis, BullMQ, Passport OAuth, Socket.IO
│   │   ├── controllers/        # Auth, Student, Job, Eligibility, Application, Chat, Notifications
│   │   ├── middlewares/        # JWT + RBAC auth, split rate limiters, upload validation
│   │   ├── routes/             # Express route definitions
│   │   ├── services/           # Gemini LLM, deterministic matcher, Redis cache, upload security, email
│   │   └── workers/            # BullMQ resumeParser worker
│   ├── tests/                  # Offline unit & integration test suites
│   └── benchmarks/             # Job feed, matcher, resume enqueue, and Socket.IO load benchmarks
└── frontend/
    ├── src/
    │   ├── components/         # Layout, ProtectedRoute, LiveChatDrawer, NotificationBell
    │   ├── lib/                # Axios client + interceptors, Socket.IO client
    │   ├── pages/              # Landing, Auth, Student, Recruiter, and Admin dashboards
    │   └── store/              # Zustand auth and chat stores
    └── tests/                  # Optimistic chat UI reconciliation unit tests
```

---

## Getting Started

### Prerequisites

- Node.js 24+
- PostgreSQL & Redis (local or Neon + Upstash)

### 1. Clone the repository

```bash
git clone https://github.com/ayushhh-here/JobJog.git
cd JobJog
```

### 2. Backend setup

```bash
cd backend
npm ci
cp .env.example .env
npx prisma generate
npx prisma migrate deploy
npm run dev
```

### 3. Frontend setup

```bash
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173` — Vite proxies `/api` to `http://localhost:5000` in development.

---

## API Endpoints

| Method & Path | Access | Description |
|---|---|---|
| `GET /api/health` | Public | Health check with uptime and environment metadata |
| `POST /api/auth/register` & `/login` | Public | Register or sign in and receive a JWT |
| `GET /api/auth/google` | Public | Start Google OAuth 2.0 flow |
| `GET /api/student/profile` | Student | Fetch parsed student profile and skills |
| `POST /api/student/resume/signature` | Student | Get signed Cloudinary upload params + `uploadToken` |
| `POST /api/student/resume` | Student | Enqueue uploaded PDF in BullMQ (`202 Accepted`) |
| `GET /api/jobs` | Public / Auth | Fetch active jobs (served from Redis cache when warm) |
| `POST /api/jobs` | Recruiter, Admin | Create job posting and extract skills via Gemini |
| `GET /api/eligibility/matches` | Student | Ranked job matches with deterministic scores & skill gaps |
| `POST /api/jobs/:jobId/apply` | Student | Apply to a job (enforces `matchScore >= 50`) |
| `PATCH /api/jobs/applications/:id/status` | Recruiter, Admin | Shortlist/reject applicant and open chat on shortlist |
| `GET / POST /api/chat/conversations/:id/messages` | Participant | Fetch history or send idempotent message (`tempId`) |
| `GET /api/notifications` | Auth | Fetch user notifications and unread count |

---

## Running Tests

```bash
# Backend unit tests
cd backend && npm test

# Frontend optimistic chat tests
cd frontend && npm test
```

---

## What I Learned Building This

**Decoupling slow AI work from HTTP requests**
PDF parsing and LLM extraction shouldn't block an Express route. Moving them into a BullMQ worker and notifying the frontend over Socket.IO keeps the API fast and resilient to transient failures.

**Securing direct-to-cloud uploads**
Letting the browser upload straight to Cloudinary saves server bandwidth, but it introduces trust boundaries. Signing an `uploadToken` with HMAC and verifying the asset metadata inside the worker closes the gap.

**Optimistic UI & WebSocket deduplication**
In real-time chat, both the HTTP `POST` response and the Socket.IO broadcast deliver the saved message back to the sender. Reconciling both paths using a client-generated `tempId` prevents duplicate bubbles and preserves retryability on network drops.

---

## Known Limitations & Roadmap

- Render's free tier spins down after 15 minutes of inactivity, so the first request after idle takes ~30–50s to wake up.
- Google OAuth SSO, Admin registration, and SMTP confirmation emails are optional and require their respective environment secrets (`GOOGLE_CLIENT_ID`/`SECRET`, `ADMIN_SECRET`, `SMTP_*`) to be active in production.
- [x] Live deployment on Vercel + Render with Neon Postgres & Upstash Redis
- [x] GitHub Actions CI for backend & frontend builds and unit tests
- [ ] Configure Google OAuth 2.0 SSO credentials & `BACKEND_URL` for one-click Google login
- [ ] Enable SMTP confirmation emails (Nodemailer) and `ADMIN_SECRET` for placement cell onboarding
- [x] Seed sample recruiter job postings via `npm run prisma:seed` (`backend/prisma/seed.ts`)
- [ ] Add automated E2E Playwright tests for student apply → recruiter shortlist → chat flow
- [ ] Add interview slot scheduling inside the recruiter-student chat drawer

---

## License

ISC — see [LICENSE](LICENSE).

---

<div align="center">

Built by [ayushhh-here](https://github.com/ayushhh-here) · 3rd year B.Tech · NIT Agartala

*cheers !!!*

</div>
