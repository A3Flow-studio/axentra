# Axentra

**Audience-Scoped Client Knowledge Base Portal & AI Assistant** for **Atlassian Confluence** and **Jira Service Management (JSM)** — built for **Codegeist 2026**.

Axentra lets support teams serve many JSM client organizations from a single Confluence knowledge base without leaking articles across clients. Clients sign in via *magic link*, only see `aud-all` and their own `aud-org-<CODE>` articles (a *default-deny* rule), ask an AI assistant whose context is pre-filtered in the database, and escalate to a JSM ticket in one click.

> Master project document: [`docs/Axentra_Panduan_Lengkap.md`](./docs/Axentra_Panduan_Lengkap.md)

---

## Architecture Overview & Tech Stack

| Component | Directory | Tech Stack | Hosting |
|---|---|---|---|
| **Client Portal** | [`frontend_axentra/`](./frontend_axentra) | React, Vite, TypeScript/JS, Tailwind CSS, `react-i18next` | Vercel / Netlify |
| **Backend API** | [`backend_axentra/`](./backend_axentra) | Node.js, Express, PostgreSQL (`pg`), `zod`, `pino`, `cors`, `helmet` | Render (Web Service + PostgreSQL) |
| **Forge App & Admin Console** | [`forge_axentra/`](./forge_axentra) | Atlassian Forge CLI, Forge Remote (`manifest.yml`), React Custom UI | Atlassian Forge Cloud |

---

## Recommended Folder Structure (Clean Architecture)

The structure below uses the three main directories already present in the workspace (`backend_axentra/`, `forge_axentra/`, `frontend_axentra/`) to stay consistent with the team setup, while mapping the naming from [`docs/Axentra_Panduan_Lengkap.md`](./docs/Axentra_Panduan_Lengkap.md) (`backend`, `forge-app`, `portal`).

```text
axentra/
├── .github/
│   └── workflows/
│       └── ci.yml                       # Lint, unit tests, & automated leakage tests (B13)
├── assets/                              # Visual assets & branding (move PNG logos/mockups here)
│   ├── Axentra Clarity.png
│   └── Axentra Trust.png
├── docs/                                # Project documentation & judge materials
│   ├── Axentra_Panduan_Lengkap.md       # Master project document
│   ├── JUDGING_INSTRUCTIONS.md          # Judge installation & testing guide (English required - J04)
│   └── API_CONTRACT.md                  # Portal & Forge API request/response contract
│
├── backend_axentra/                     # (Guide: backend/) Node.js + Express + PostgreSQL
│   ├── src/
│   │   ├── config/
│   │   │   ├── env.js                   # Environment variable validation with zod
│   │   │   └── logger.js                # Pino logger configuration
│   │   ├── db/
│   │   │   ├── pool.js                  # PostgreSQL connection pool
│   │   │   ├── migrate.js               # SQL migration runner
│   │   │   └── migrations/              # 15-table schema + tsvector GIN indexes
│   │   │       ├── 001_init_tenants_and_tokens.sql
│   │   │       ├── 002_orgs_users_articles.sql
│   │   │       ├── 003_auth_chat_requests.sql
│   │   │       └── 004_logs_usage_sync.sql
│   │   ├── middleware/
│   │   │   ├── verifyFit.js             # Forge Invocation Token (FIT) & appId verification
│   │   │   ├── requireSession.js        # Portal httpOnly cookie & tenant slug validation
│   │   │   ├── rateLimit.js             # Login IP/email throttling & daily AI quota
│   │   │   ├── validate.js              # Request validation middleware using zod
│   │   │   └── errorHandler.js          # Uniform error handling (no stack trace leaks)
│   │   ├── routes/
│   │   │   ├── health.routes.js         # GET /health
│   │   │   ├── forge.routes.js          # POST /forge/sync, /forge/token-refresh
│   │   │   ├── admin.routes.js          # /forge/admin/* (overview, settings, orgs, articles, preview, demo)
│   │   │   └── portal.routes.js         # /portal/:slug/* (auth, me, home, search, articles, chat, requests)
│   │   ├── services/
│   │   │   ├── audienceFilter.service.js # SINGLE SOURCE OF TRUTH for audience filtering (default-deny)
│   │   │   ├── sync.service.js          # Confluence + JSM sync orchestration (upsert & prune)
│   │   │   ├── labelParser.service.js   # Parser for aud-all, aud-org-*, aud-internal
│   │   │   ├── htmlToText.service.js    # Confluence storage -> plain text conversion
│   │   │   ├── tenant.service.js        # Tenant auto-registration & system token encryption
│   │   │   ├── auth.service.js          # Magic links (hash-only, 15m TTL, single-use) & sessions
│   │   │   ├── search.service.js        # PostgreSQL full-text search ('simple' tsvector)
│   │   │   ├── assistant.service.js     # Safe prompt builder (articles = data) & AI fallback
│   │   │   ├── jsmRequest.service.js    # Escalate conversations to a JSM request
│   │   │   └── demo.service.js          # Load / clear demo data (is_demo flag)
│   │   ├── clients/
│   │   │   ├── atlassian.client.js      # Confluence REST v2 & JSM API wrapper via apiBaseUrl
│   │   │   ├── llm.client.js            # LLM provider wrapper + timeout & budget guard
│   │   │   └── email.client.js          # Resend / Postmark / SMTP wrapper
│   │   ├── app.js                       # Express app setup, helmet, cors, routes
│   │   └── index.js                     # Server entry point
│   ├── tests/
│   │   ├── setup/                       # Test helpers & multi-tenant seed (Alfa, Beta, Gamma)
│   │   ├── leakage/                     # MANDATORY M1: cross-client isolation, default-deny, multi-org tests
│   │   ├── auth.test.js                 # Tests for expired/reused magic links & neutral responses
│   │   └── fit.test.js                  # Tests rejecting fake FIT / wrong appId
│   ├── .env.example
│   └── package.json
│
├── frontend_axentra/                    # (Guide: portal/) React + Vite + Tailwind + i18n
│   ├── public/
│   ├── src/
│   │   ├── app/
│   │   │   ├── App.tsx                  # Root providers (Router, i18n, AuthContext)
│   │   │   └── routes.tsx               # Routes under /portal/:slug/*
│   │   ├── components/
│   │   │   ├── ui/                      # Accessible base components (Button, Input, Badge, Card, EmptyState, Skeleton)
│   │   │   └── layout/                  # PortalShell, Header, LanguageSwitcher, ErrorBoundary
│   │   ├── features/
│   │   │   ├── auth/                    # Sign-in (magic link) & Invalid link screens
│   │   │   ├── home/                    # Home (search, org articles, public articles, recent requests)
│   │   │   ├── search/                  # Search results + URL query sync (?q=)
│   │   │   ├── article/                 # Article detail + Helpful/Not helpful buttons + related articles
│   │   │   ├── assistant/               # AI Assistant screen, source chips, fallback to search
│   │   │   ├── requests/                # Create JSM request, Success screen, & My requests
│   │   │   └── profile/                 # Language settings & sign out
│   │   ├── hooks/                       # useAuth, useDebounce, usePortalSlug
│   │   ├── i18n/
│   │   │   ├── index.ts
│   │   │   └── locales/
│   │   │       ├── en.json              # Default language (judge default)
│   │   │       └── id.json              # Indonesian (optional)
│   │   ├── mocks/                       # Mock data (Alfa, Beta, Gamma) for parallel UI work (Dec 6–13)
│   │   │   ├── handlers.ts              # Automatic switch via VITE_USE_MOCK=true
│   │   │   └── fixtures.ts
│   │   ├── services/
│   │   │   └── apiClient.ts             # Fetch wrapper with credentials: 'include' & error mapping
│   │   ├── types/                       # TypeScript interfaces (Article, Org, Message, Request)
│   │   └── main.tsx
│   ├── .env.example                     # VITE_API_BASE_URL, VITE_USE_MOCK
│   ├── index.html
│   └── package.json
│
├── forge_axentra/                       # (Guide: forge-app/) Forge app + Admin Console Custom UI
│   ├── manifest.yml                     # endpoint, scheduledTrigger (hourly), webtrigger, remotes, adminPage, scopes
│   ├── package.json
│   ├── src/
│   │   └── index.js                     # Minimal handler for any local Forge functions/resolvers
│   └── static/
│       └── admin-ui/                    # React Custom UI (admin console inside Confluence)
│           ├── src/
│           │   ├── components/          # Shared UI components + PreviewModeBanner
│           │   ├── features/
│           │   │   ├── wizard/          # 4-step wizard (Space, JSM Project, Slug, Initial sync)
│           │   │   ├── orgs/            # JSM organization management & label codes
│           │   │   ├── articles/        # Article list, audience status, Unlabeled filter
│           │   │   ├── preview/         # View as client (using the admin preview API)
│           │   │   ├── questions/       # Unanswered questions
│           │   │   ├── dashboard/       # 7-day metric cards
│           │   │   └── settings/        # AI toggle, daily limit, Sync now, Load/Clear demo data
│           │   ├── services/
│           │   │   └── forgeRemote.ts   # Backend calls via @forge/bridge invokeRemote
│           │   ├── App.tsx
│           │   └── main.tsx
│           └── package.json
│
├── .gitignore                           # Excludes node_modules, .env, dist, build, .forge
├── .env.example                         # Cross-service environment variable summary
└── README.md                            # This file
```

> **Note:** The folder structure above is already implemented as a ready-to-use starter *scaffold* in this workspace.

---

## Clean Architecture Principles for Axentra

1. **One Permission Gateway (`audienceFilter.service.js`)**
   Every endpoint returning articles to clients (`home`, `search`, `articles/:id`, `assistant`, and `admin/preview`) **must** use the same filtering function/query:
   - Always include `tenant_id`.
   - Apply the `aud-all` / `aud-org-<CODE>` rules, reject `aud-internal`, and enforce *default-deny* for unlabeled articles.
   - Articles that must not be accessed return a `404` identical to a non-existent article.
2. **Data vs AI Instruction Boundary (`assistant.service.js`)**
   Article text that has not passed `audienceFilter` must never enter the LLM prompt. The AI only receives legitimate article text as data (no *tool calling*), leaving no *cross-tenant prompt injection* gap.
3. **Parallel UI & Backend Development (`frontend_axentra/src/mocks/`)**
   The portal UI was developed in parallel starting December 6 with mock data (`VITE_USE_MOCK=true`), then connected to the real API (`VITE_USE_MOCK=false`) without changing view components—only through the `services/apiClient.ts` layer.
4. **Explicit Configuration per Environment**
   The Render backend uses Root Directory `backend_axentra`. The Vercel/Netlify portal uses Root Directory `frontend_axentra`. The Forge app is deployed from `forge_axentra`. Never commit `.env`, Atlassian tokens, or LLM keys.

---

## UI/UX Standards (`web-design-guidelines`)

Since the project is still in its early stage (no React components in `frontend_axentra/` yet), use the following checklist from the **Vercel Web Interface Guidelines** when building the Client Portal and Admin Console screens:

- **Semantics & Accessibility:** Use `<button>` for actions and `<a href>`/`<Link>` for navigation (avoid `<div onClick>`). Every icon button (such as chat send, modal close, copy link) must have an `aria-label`. Use `aria-live="polite"` for assistant *loading* states, *magic link* success messages, and form validation.
- **Focus States:** Never remove outlines without a replacement; use `focus-visible:ring-2` so keyboard navigation stays visible. Make sure the *sticky* header does not cover the focused element.
- **Form & Magic Link UX:**
  - Always use `<label htmlFor="...">`, `type="email"`, `autoComplete="email"`, and `spellCheck={false}` on email and organization code inputs.
  - Never block *paste* (`onPaste`).
  - Show validation errors right next to the related field and move focus to the first error on submit.
  - Keep the submit button enabled until the request starts, then show a *loading* indicator while the request is in flight.
- **Layout & Content Handling:**
  - All text containers in article lists and assistant source chips must handle long titles (`truncate` or `line-clamp-*` with `min-w-0` inside flex children).
  - Design helpful *empty states* (e.g., empty search → show *Ask assistant* and *Create request* buttons; unlabeled articles → show a link to the labeling guide).
- **Navigation & Destructive Actions:**
  - Sync search queries and active filters to the URL (`?q=...`) so pages can be *refreshed* or shared.
  - Destructive Admin Console actions such as **Clear demo data** must use a confirmation dialog before executing.
- **Mobile & Motion:**
  - Minimum `<input>` font size of `16px` on mobile so iOS Safari does not auto-zoom on focus.
  - Minimum `44x44px` click/touch targets on mobile.
  - Respect `prefers-reduced-motion` on all *skeleton* transitions and animations.

> Once UI components start being written in `frontend_axentra/src/`, run an automated review by invoking `/web-design-guidelines`.

---

## Agent Skills Recommendations (`/find-skills`)

To speed up development with AI coding agents for Axentra's tech stack, the recommended skills are:

### Already Installed in This Environment
- `web-design-guidelines` — Accessibility, semantics, form UX, and React/Tailwind UI layout audits.
- `frontend-design` & `ui-ux-pro-max` — Visual design direction, typography, color palette, and design systems for the portal & admin console.
- `test-driven-development` — Ideal for writing **leakage tests (M1)** and **FIT verification** before route implementation.
- `systematic-debugging` & `verification-before-completion` — Thorough debugging and verification before merging to `main`.

### Additional Recommendations from the Ecosystem (`skills.sh`)
1. **Atlassian Forge Skills** *(official from Atlassian)* — Helps with *scaffolding*, `manifest.yml`, Forge Remote debugging, and security reviews.
   ```bash
   npx skills add atlassian/forge-skills
   ```
2. **Vercel Agent Skills (`vercel-react-best-practices` & `web-design-guidelines`)** *(official from Vercel)* — React performance optimization (eliminating waterfalls, bundle size, re-renders) and UI standards.
   ```bash
   npx skills add vercel-labs/agent-skills
   ```
3. **PostgreSQL Best Practices** *(from Supabase)* — Schema optimization, `tsvector` GIN indexes, and multi-tenant PostgreSQL queries.
   ```bash
   npx skills add supabase/agent-skills
   ```
4. **Vite Tooling Skill** *(from antfu)* — Best practices for Vite configuration, environment variables, and portal builds.
   ```bash
   npx skills add antfu/skills --skill vite
   ```

> Other skills can be explored via the `npx skills find <keyword>` CLI or at [skills.sh](https://skills.sh/).

---

## Quick Start (Local Development)

### 1. Local PostgreSQL Database
```bash
docker run --name axentra-db -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=axentra -p 5432:5432 -d postgres:16
```

### 2. Backend (`backend_axentra/`)
```bash
cd backend_axentra
cp .env.example .env
npm install
npm run migrate
npm run dev
# Health check: GET http://localhost:3000/health
# Run leakage tests: npm test
```

### 3. Client Portal (`frontend_axentra/`)
```bash
cd frontend_axentra
cp .env.example .env
npm install
npm run dev
```

### 4. Forge App & Admin Console (`forge_axentra/`)
```bash
cd forge_axentra/static/admin-ui
npm install && npm run build

cd ../..
forge lint
forge deploy
forge install --upgrade
```

---

## Git & Team Conventions
- `main` is always stable and deploy-ready.
- Use one branch per task (e.g., `feat/b02-verify-fit`, `feat/d08-portal-home`).
- Every PR must be reviewed by at least 1 other team member before merging to `main`.
- **Critical milestones:** M1 (Dec 11: sync & green leakage tests), M2 (Dec 16: client E2E flow), M3 (Dec 19: runs on a clean site), Code Freeze (Dec 20), Submit (Dec 21).
