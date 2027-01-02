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

**English** · [Tiếng Việt](./README.vi.md) · [Live App](https://netlens-three.vercel.app) · [Open Analyzer](https://netlens-three.vercel.app/app) · [Security Policy](./SECURITY.md)

</div>

---

## Why NetLens?

Chrome DevTools `.har` exports and SQL `EXPLAIN` plans are essential for debugging slow APIs and database bottlenecks—but uploading raw `.har` files to third-party SaaS tools leaks **JWTs, session cookies, API keys, and customer PII**.

**NetLens** processes everything **100% locally inside your browser Web Worker** (`0 bytes` uploaded):
- Open `F12 → Network` while dropping a `.har` file—you can verify **zero outbound network requests** leave your machine.
- Compresses raw captures (`~45,000` tokens) into a double-redacted **`~180`-token summary (`99.6%` reduction)** only when you explicitly request AI Diagnosis.

| Capability | Typical Cloud HAR / APM Tools | NetLens (Local-First) |
| :--- | :--- | :--- |
| **Credential Privacy** | Uploads raw `.har` with cookies & JWTs | **0 bytes uploaded** · 5-rule browser redaction + Before/After proof |
| **SQL Execution Plans** | Single-DB only or paid APM agent | **4 SQL Engines** (PostgreSQL, SQL Server, MySQL/MariaDB, SQLite) |
| **Account & Setup** | Login wall & cloud ingestion keys | **Zero-auth** · open `/app` and drop a capture in 1 second |
| **Local Dev N+1 Stream** | External tunnel or SaaS agent | Loopback `127.0.0.1:3001` RAM collector + 6 dev middleware snippets |

---

## Key Features

| Module | What It Does |
| :--- | :--- |
| **1. Privacy Redaction Proof** | Parses `.har` files up to `30 MB` off the main thread, redacts 5 secret classes (JWT/Bearer, Cookies, API/CSRF/Session headers, Emails/Phones, sensitive URL query & `#fragment` params), and displays a live **Before vs After** diff table with one-click **Copy Safe JSON**. |
| **2. Interactive HTTP Waterfall & Rule Engine** | Dynamic KPI cards, timing breakdown (`DNS`, `Connect`, `TTFB`, `Download`), and deterministic 2-tier bottleneck detection: **N+1 SQL**, **Duplicate API Calls**, **Heavy Payload (>300 KB)**, and **Slow Server TTFB (>500 ms)** with built-in EN/VI local diagnostics. |
| **3. Multi-DB SQL EXPLAIN Tree** | Pure TypeScript parsers + interactive React Flow execution tree supporting **4 database engines**: **PostgreSQL** (`EXPLAIN ANALYZE FORMAT JSON`), **SQL Server** (`.sqlplan` XML / `SET STATISTICS XML ON`), **MySQL / MariaDB** (`EXPLAIN FORMAT=JSON`), and **SQLite** (`EXPLAIN QUERY PLAN` JSON/CLI/tabular). Flags Heavy Seq/Table Scans and Row Estimation Mismatches (`>= 10x`). |
| **4. Compact AI Diagnosis & Capability Snapshots** | Compresses top findings into a `< 300`-token summary for multi-provider AI (`Gemini`, `Groq`, `OpenRouter`). Zero-auth sharing via `nanoid(10)` capability URLs (`/s/[id]`) with TTL expiry (`1–30` days) and SHA-256 delete token protection. |
| **5. Local Live Stream Collector** | Standalone loopback-only collector (`http://127.0.0.1:3001`, 200-event RAM ring buffer, zero extra dependencies) + dev-only middleware snippets for **ASP.NET Core + EF Core**, **Next.js**, **Express**, **FastAPI**, **Flask**, and **Spring Boot**. |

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

Open `http://localhost:3000`. Built-in samples (`slow-ecommerce.har` plus PostgreSQL, SQL Server, MySQL, and SQLite execution plans) are ready to try with one click—no backend setup required for local analysis.

### 2. Optional: Enable Local Live Stream Collector

In a second terminal (requires **Node.js 24+**):

```bash
npm run collector
```

Switch the top bar to **Local Live Stream** and copy the dev-only middleware snippet for your backend stack from the **Quick Connect** panel.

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
- **Backend & Persistence:** PostgreSQL + Drizzle ORM, Upstash Redis (with local memory fallback)
- **Local Collector:** Standalone Node.js v24 `node:http` server (`collector/server.ts`)

---

## Contributing & License

Contributions are welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md), [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md), and [SECURITY.md](./SECURITY.md).

Released under the [MIT License](./LICENSE).
