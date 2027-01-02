# Changelog

All notable changes to **NetLens** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] - 2027-01-02

### Added
- **Standalone NetLens Local Agent (`.exe` & `.cjs`):**
  - Added `collector/entry-standalone.ts` and `collector/build-exe.mjs` (Node 24 SEA + `esbuild` + `postject`) to package `netlens-collector-win-x64.exe` (Windows zero-clone, zero-Node executable), `netlens-collector.cjs` (cross-platform single file), and `SHA256SUMS.txt`.
  - Added automated GitHub Actions release workflow (`.github/workflows/release.yml`) to build, smoke-test, and publish Windows `.exe` + `.cjs` + checksums automatically on `v*` tags.
- **Direct Hosted Web → Local Agent Live Stream:**
  - Upgraded `collector/server.ts` CORS allowlist with exact origin `https://netlens-three.vercel.app` and Chrome Private Network Access (`Access-Control-Allow-Private-Network: true`) while continuing to reject unauthorized origins (`403`).
  - Upgraded `useLiveStream` and `LiveStreamView` so `https://netlens-three.vercel.app/app?mode=live` automatically connects to `http://127.0.0.1:3001` as soon as the user launches the `.exe` Agent, with direct download buttons in both Live Stream and Landing `#cai-dat`.

## [1.0.0] - 2027-01-02

Initial public release of **NetLens — Local-First HAR & Multi-DB SQL Performance Observability**.

### Added
- **Local-First Browser Engine (`src/lib/core/`, Web Worker):**
  - Chrome/Edge `.har` parser supporting captures up to `30 MB` off the main thread (`src/workers/analyze.worker.ts`).
  - 5-class immutable Privacy Redactor (JWT/Bearer, Cookies, API/CSRF/Session headers, Emails/Phones, sensitive URL query & `#fragment` parameters) with live **Before vs After** diff proof and one-click **Copy Safe JSON**.
  - 2-tier deterministic Rule Engine detecting **N+1 SQL loops**, **Duplicate API calls**, **Heavy Payload (>300 KB)**, **Slow Server TTFB (>500 ms)**, **Heavy Seq/Table Scans**, and **Row Estimation Mismatches (`>= 10x`)** with built-in EN/VI local fix recommendations.
- **Interactive HTTP Waterfall & Span Inspector (`/app`):**
  - Dynamic KPI cards, filter/search toolbar, 4-phase timing breakdown (`DNS`, `Connect`, `TTFB`, `Download`), normalized SQL span viewer, and bilingual `EN/VI` support.
- **Multi-DB SQL EXPLAIN Tree (4 Engines):**
  - Pure TypeScript parsers and interactive React Flow tree supporting **PostgreSQL** (`EXPLAIN ANALYZE FORMAT JSON`), **SQL Server** (`.sqlplan` XML / `SET STATISTICS XML ON`), **MySQL / MariaDB** (`EXPLAIN FORMAT=JSON`), and **SQLite** (`EXPLAIN QUERY PLAN` JSON, CLI tree, and pipe table), with 4 built-in one-click sample plans.
- **Compact AI Diagnosis & Zero-Auth Capability Snapshots:**
  - `99.6%` context compression (`~45,000` raw HAR tokens → `~180` double-redacted tokens) via multi-provider AI Adapter (`Gemini`, `Groq`, `OpenRouter`) with `<untrusted_summary_json>` prompt-injection delimiters.
  - Zero-auth sharing via `nanoid(10)` capability URLs (`/s/[id]`), configurable TTL (`1–30` days), server-side Layer-2 redaction re-scan, PostgreSQL + Drizzle ORM storage, Upstash Redis / bounded in-memory rate limiting, and `SHA-256` `timingSafeEqual` delete token verification.
- **Local Live Stream Collector (`collector/server.ts`) & 6 Backend Middleware Snippets:**
  - Zero-dependency Node.js 24 loopback collector (`127.0.0.1:3001`, 200-event FIFO RAM ring buffer, DNS rebinding `Host` guard, strict CORS).
  - Pre-configured dev-only middleware snippets for **ASP.NET Core + EF Core**, **Next.js**, **Express**, **FastAPI**, **Flask**, and **Spring Boot**.
- **Brand Identity, Interactive Landing Page & 25s Product Film:**
  - Custom NetLens Optical Aperture + Waterfall SVG mark, multi-size `favicon.ico`, `apple-icon`, and `opengraph-image`.
  - 8-section interactive Landing Page (`/`) featuring a live `redactUnknown()` sandbox, clickable Waterfall & 4-DB SQL tree, AI compression inspector, Live Stream simulator, `#cai-dat` setup hub, and embedded 25-second 1080p 60fps Remotion product film with stereo lo-fi audio.
  - Complete open-source documentation (`README.md`, `README.vi.md`, `docs/USER_GUIDE.md`, `LICENSE`, `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`) and 117 automated Vitest tests.
