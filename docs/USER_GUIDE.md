# NetLens User Guide

Complete walkthrough for analyzing `.har` captures, Multi-DB SQL execution plans, and real-time local backend traffic with **0 bytes** of sensitive telemetry uploaded.

---

## 1. Export & Inspect Chrome DevTools `.har` Files

1. Open Chrome or Edge on the slow page and press `F12` → **Network** tab.
2. Check **Preserve log** and reproduce the slow user flow.
3. Click the **Export HAR** button (down-arrow icon in the Network toolbar) and save `trace.har` (up to `30 MB`).
4. Open **[NetLens Analyzer](https://netlens-three.vercel.app/app)** (or `http://localhost:3000/app`) and drop `trace.har` into **Tab 1 — Import & Privacy Shield**.

### How to Verify `0 bytes` Uploaded
- Keep Chrome DevTools (`F12 → Network`) open on the NetLens tab while dropping your `.har` file.
- Parsing, 5-class secret redaction, and deterministic bottleneck rules all run inside `src/workers/analyze.worker.ts`.
- You will see **0 outbound network requests**—and a live **Before vs After** diff table listing every scrubbed JWT, Cookie, API Key, Email/Phone, and sensitive URL query/`#fragment` parameter.
- Click **Copy Safe JSON** anytime to export a clean, shareable trace.

---

## 2. Analyze Multi-DB SQL Execution Plans (4 Engines)

Switch to **Tab 3 — SQL EXPLAIN Tree** (`/app?tab=sql`). NetLens automatically detects the database dialect and renders an interactive React Flow tree highlighting full table scans and row estimation mismatches (`>= 10x`).

| Database Engine | How to Export the Execution Plan | Accepted Input |
| :--- | :--- | :--- |
| **PostgreSQL** | Run `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT ...;` | Paste JSON or drop `.json` |
| **SQL Server (SSMS)** | Press `Ctrl+M` (Include Actual Execution Plan), run query, right-click plan → **Save Execution Plan As...** (`.sqlplan`), or run `SET STATISTICS XML ON;` | Drop `.sqlplan` / `.xml` or paste XML |
| **MySQL / MariaDB** | Run `EXPLAIN FORMAT=JSON SELECT ...;` (or `ANALYZE FORMAT=JSON` on MariaDB / MySQL 8+) | Paste JSON or drop `.json` |
| **SQLite** | Run `EXPLAIN QUERY PLAN SELECT ...;` from CLI, DB Browser, or JSON rows `[{"id":2,"parent":0,"detail":"SCAN orders"}]` | Paste text/JSON or drop `.txt` / `.json` |

> **Built-in 1-Click Samples:** Each of the 4 engines has a ready-to-load slow query plan inside Tab 3 so you can inspect the tree without connecting any database.

---

## 3. Local Live Stream & 6 Backend Middleware Snippets

Use **Local Live Stream** to catch **N+1 SQL queries** and **Duplicate API Calls** while developing your backend locally—without tunnels or cloud APM agents.

### Start the Loopback Agent (Zero Clone Needed)

- **Windows (`.exe` — no Node.js or `git clone` required):** Download [`netlens-collector-win-x64.exe`](https://github.com/LeHai1004/netlens/releases/latest/download/netlens-collector-win-x64.exe) from GitHub Releases and double-click it. It starts `http://127.0.0.1:3001` and opens `https://netlens-three.vercel.app/app?mode=live` automatically.
- **macOS / Linux (single file):** Download [`netlens-collector.cjs`](https://github.com/LeHai1004/netlens/releases/latest/download/netlens-collector.cjs) and run `node netlens-collector.cjs`.
- **From source (Node.js 24+):**

```bash
npm run collector
```

- Listens strictly on `http://127.0.0.1:3001` (rejects non-loopback `Host` headers and unauthorized origins; supports Chrome/Edge Private Network Access for `https://netlens-three.vercel.app`).
- Holds the latest **200 requests** in an in-memory FIFO ring buffer (never writes to disk).
- Runs Layer-2 secret redaction and the deterministic N+1 Rule Engine locally.

### Connect Your Backend (Dev-Only)

Open `http://localhost:3000/app?mode=live`, expand **Quick Connect Middleware**, and copy the pre-configured snippet for your stack:

- **ASP.NET Core + EF Core** (`DbCommandInterceptor` capturing real T-SQL / PostgreSQL / MySQL queries)
- **Next.js App Router**
- **Express**
- **FastAPI**
- **Flask**
- **Spring Boot**

All snippets include environment guards (`Development` / `NODE_ENV !== 'production'`), non-blocking `<= 500ms` timeouts, and never forward `Authorization` or `Cookie` headers.

---

## 4. Optional AI Diagnosis & Zero-Auth Snapshot Sharing

NetLens stays 100% functional without any backend database or AI key. When self-hosted or used on Vercel with environment variables configured:

- **AI Diagnosis (`POST /api/analyze`):** Only triggers on explicit click. Compresses raw traces (`~45,000` tokens) into a double-redacted **`~180`-token** structured summary (`99.6%` smaller) containing top findings and SQL dialect metadata—never raw `.har` payloads.
- **Zero-Auth Sharing (`/s/[id]`):** Generates an unguessable `nanoid(10)` capability URL with configurable TTL (`1–30` days), re-scans every field server-side before saving to PostgreSQL, and stores only the `SHA-256` hash of your delete token so only the creator's browser can delete the snapshot early.
