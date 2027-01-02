<div align="center">

# NetLens

**Local-First HAR & Multi-DB SQL Performance Observability**

*70% Deterministic Local Engine (Web Worker) + 30% Compact AI Diagnosis (~180 tokens)*

[![CI](https://github.com/LeHai1004/netlens/actions/workflows/ci.yml/badge.svg)](https://github.com/LeHai1004/netlens/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Next.js 16](https://img.shields.io/badge/Next.js-16.5-black?logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tests](https://img.shields.io/badge/Vitest-117%20passing-10b981?logo=vitest&logoColor=white)](#quality-gates)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-000000?logo=vercel)](https://netlens-three.vercel.app)

**English** · [Tiếng Việt](./README.vi.md) · [Live App](https://netlens-three.vercel.app) · [Open Analyzer](https://netlens-three.vercel.app/app) · [User Guide](./docs/USER_GUIDE.md) · [Security](./SECURITY.md)

<br />

<a href="https://netlens-three.vercel.app/demo/netlens-demo.mp4">
  <img src="./public/demo/showcase-intro.jpg" alt="NetLens 25s Product Film — Click to watch 1080p 60fps demo" width="880" />
</a>

<sub>▶ <b><a href="https://netlens-three.vercel.app/demo/netlens-demo.mp4">Watch the 25s Product Film (1080p · 60fps · Lo-fi Audio)</a></b> — or open the <a href="https://netlens-three.vercel.app">interactive landing page</a> and click <b>Watch 25s film</b>.</sub>

</div>

---

## Documentation & Quick Navigation

| Topic | Direct Links |
| :--- | :--- |
| **Getting Started** | [Launch Web App (`/app`)](https://netlens-three.vercel.app/app) · [Quick Start (Self-Host)](#quick-start) · [Export `.har` Guide](./docs/USER_GUIDE.md#1-export--inspect-chrome-devtools-har-files) |
| **Core Walkthrough** | [Privacy Redaction Proof](#1-privacy-redaction-proof) · [HTTP Waterfall & N+1](#2-http-waterfall--n1-rule-engine) · [4-Engine SQL Tree](#3-multi-db-sql-explain-tree-4-engines) |
| **Local Dev Stream** | [Loopback Collector (`127.0.0.1:3001`)](./docs/USER_GUIDE.md#3-local-live-stream--6-backend-middleware-snippets) · [6 Backend Middleware Snippets](./docs/USER_GUIDE.md#connect-your-backend-dev-only) |
| **Privacy & Security** | [5-Layer Defense Architecture](#architecture-overview) · [Security Policy](./SECURITY.md) · [Contributing](./CONTRIBUTING.md) |

---

## Why NetLens?

Chrome DevTools `.har` exports and SQL `EXPLAIN` plans are essential for debugging slow APIs and database bottlenecks—but uploading raw `.har` files to third-party SaaS tools leaks **JWTs, session cookies, API keys, and customer PII**.

**NetLens** processes everything **100% locally inside your browser Web Worker** (`0 bytes` uploaded):
- Open `F12 → Network` while dropping a `.har` file to verify **zero outbound network requests** leave your machine.
- Compresses raw captures (`~45,000` tokens) into a double-redacted **`~180`-token summary (`99.6%` reduction)** only when you explicitly click **AI Diagnosis**.

| Capability | Typical Cloud HAR / APM Tools | NetLens (Local-First) |
| :--- | :--- | :--- |
| **Credential Privacy** | Uploads raw `.har` with cookies & JWTs | **0 bytes uploaded** · 5-rule browser redaction + Before/After proof |
| **SQL Execution Plans** | Single-DB only or paid APM agent | **4 SQL Engines** (PostgreSQL, SQL Server, MySQL/MariaDB, SQLite) |
| **Account & Setup** | Login wall & cloud ingestion keys | **Zero-auth** · open `/app` and drop a capture in 1 second |
| **Local Dev N+1 Stream** | External tunnel or SaaS agent | Loopback `127.0.0.1:3001` RAM collector + 6 dev middleware snippets |

---

## Inside NetLens

### 1. Privacy Redaction Proof

Drop `.har` files up to `30 MB` off the main thread. NetLens automatically scrubs **JWT/Bearer tokens, Cookies, API/CSRF/Session headers, Emails/Phones, and sensitive URL query & `#fragment` parameters**—then shows an interactive **Before vs After** proof table with one-click **Copy Safe JSON**.

<p align="center">
  <img src="./public/demo/netlens-demo-poster.jpg" alt="NetLens Privacy Shield — Before vs After Redaction Diff" width="840" />
</p>

### 2. HTTP Waterfall & N+1 Rule Engine

Inspect dynamic KPI metrics, 4-phase timing breakdown (`DNS`, `Connect`, `TTFB`, `Download`), and deterministic 2-tier bottleneck alerts: **N+1 SQL loops**, **Duplicate API calls**, **Heavy Payload (>300 KB)**, and **Slow Server TTFB (>500 ms)**—complete with local EN/VI fix recommendations.

<p align="center">
  <img src="./public/demo/showcase-waterfall.jpg" alt="NetLens HTTP Waterfall and Deterministic N+1 Detection" width="840" />
</p>

### 3. Multi-DB SQL EXPLAIN Tree (4 Engines)

Pure TypeScript parsers + interactive React Flow execution graph supporting **4 database engines** out of the box. Heavy `Seq / Table Scans` and `>= 10x` row estimation mismatches light up automatically.

<p align="center">
  <img src="./public/demo/showcase-sql-tree.jpg" alt="NetLens Multi-DB SQL EXPLAIN Tree across PostgreSQL, SQL Server, MySQL, and SQLite" width="840" />
</p>

| Engine | Export Command |
| :--- | :--- |
| **PostgreSQL** | `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT ...;` |
| **SQL Server (SSMS)** | `Ctrl+M` → **Save Execution Plan As... (`.sqlplan`)** or `SET STATISTICS XML ON;` |
| **MySQL / MariaDB** | `EXPLAIN FORMAT=JSON SELECT ...;` |
| **SQLite** | `EXPLAIN QUERY PLAN SELECT ...;` (JSON rows, CLI tree, or pipe table) |

> See [docs/USER_GUIDE.md](./docs/USER_GUIDE.md) for detailed export screenshots and troubleshooting.

---

## Architecture Overview

```mermaid
flowchart LR
  HAR[".har / SQL EXPLAIN\n(Up to 30 MB / 5 MB)"] --> WW["Browser Web Worker\nParse → Redact → Rule Engine"]
  WW --> UI["Next.js App UI\nRedaction Diff · Waterfall · SQL Tree"]
  UI -->|"Explicit click (~180 tokens)"| AI["POST /api/analyze\nZod + Rate Limit + Layer-2 Redact"]
  AI --> LLM["AI Adapter\nGemini / Groq / OpenRouter"]
  UI -->|"Explicit Share (<= 512 KB)"| SNAP["POST /api/snapshots\nLayer-2 Redact → PostgreSQL"]
  DEV["Local Backend Dev\n(6 Stack Snippets)"] -->|"Loopback HTTP"| COL["collector/server.ts\n127.0.0.1:3001 (RAM 200)"]
  COL -->|"1.5s Poll (Local only)"| UI
```

---

## Quick Start

### 1. Run the Web Application

```bash
git clone https://github.com/LeHai1004/netlens.git
cd netlens
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Built-in samples (`slow-ecommerce.har` plus PostgreSQL, SQL Server, MySQL, and SQLite execution plans) work immediately with one click—no database or AI API key required for local analysis.

### 2. Optional: Enable Local Live Stream (Zero Clone — 1-Click `.exe` Agent)

You do **not** need to clone this repo or install Node.js to use Live Stream on `https://netlens-three.vercel.app/app?mode=live`:

- **Windows:** Download [`netlens-collector-win-x64.exe`](https://github.com/LeHai1004/netlens/releases/latest/download/netlens-collector-win-x64.exe) from GitHub Releases and double-click it. It starts `127.0.0.1:3001` and opens the live dashboard automatically (Chrome / Edge / Firefox).
- **macOS / Linux:** Download [`netlens-collector.cjs`](https://github.com/LeHai1004/netlens/releases/latest/download/netlens-collector.cjs) and run `node netlens-collector.cjs`.
- **From source (Node.js 24+):** Run `npm run collector` in a second terminal.

Copy the dev-only middleware snippet for **ASP.NET Core + EF Core**, **Next.js**, **Express**, **FastAPI**, **Flask**, or **Spring Boot** from the **Quick Connect** panel.

### 3. Environment Variables (Optional for AI & Shared Snapshots)

See [`.env.example`](./.env.example):

| Variable | Purpose |
| :--- | :--- |
| `DATABASE_URL` | PostgreSQL connection string (Neon / Supabase / local) for `/s/[id]` snapshots |
| `AI_PROVIDER` | `gemini` (default), `groq`, or `openrouter` |
| `AI_API_KEY` | Server-only API key for the selected AI provider |
| `UPSTASH_REDIS_REST_URL` / `TOKEN` | Optional distributed rate limiting (falls back to bounded in-memory limiter locally) |
| `RATE_LIMIT_SALT` | Random salt for hashing client IPs in rate-limit buckets |

---

## Quality Gates

```bash
npm run lint                # ESLint (0 errors, 0 warnings)
npx tsc --noEmit            # Strict TypeScript check (web app)
npm run typecheck:collector # Independent collector typecheck
npm test                    # Vitest suite (14 suites, 117 tests)
npm run build               # Next.js 16 Turbopack production build
```

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript Strict
- **UI & Visualization:** Tailwind CSS 4, Lucide Icons, React Flow (`@xyflow/react`)
- **Core Engine:** Pure TypeScript (`src/lib/core/`), Web Worker, Zod v4, Vitest
- **Storage & Edge Protection:** PostgreSQL + Drizzle ORM, Upstash Redis
- **Demo Video Studio:** Isolated Remotion 4 composition (`video/`)

---

## Contributing & License

Contributions are welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md), [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md), and [SECURITY.md](./SECURITY.md).

Released under the [MIT License](./LICENSE).
