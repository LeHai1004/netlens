# Contributing to NetLens

Thank you for your interest in contributing to **NetLens**! This guide covers local setup, architectural boundaries, and verification requirements.

## Prerequisites

- **Node.js 24+** (required for native TypeScript execution of `collector/server.ts`)
- **npm 10+** (on Windows PowerShell, use `npm.cmd` and `npx.cmd`)
- Optional: PostgreSQL (local or Neon/Supabase) for testing `/api/snapshots` persistence, and an AI API key (`gemini`, `groq`, or `openrouter`) for `/api/analyze`.

## Local Development Setup

```bash
git clone https://github.com/LeHai1004/netlens.git
cd netlens
npm install
cp .env.example .env.local
```

Run the web application:

```bash
npm run dev
```

Optionally run the standalone Local Live Stream Collector in a second terminal (`http://127.0.0.1:3001`):

```bash
npm run collector
```

## Architectural Boundaries (Mandatory)

Pull requests must preserve the core layer isolation:

1. **`src/lib/core/` — Pure TypeScript only:** Zero imports of React, Next.js, database clients, Redis, Node built-ins, or `fetch`.
2. **`src/components/` — UI rendering only:** Never query the database directly, read server AI keys, parse `.har` files on the main thread, or import from `collector/`.
3. **`src/app/api/` — Hardened API boundary:** Validate all payloads with Zod, enforce streaming byte limits (`8 KB` / `512 KB`), apply rate limiting, and run Layer-2 `redactUnknown` / `redactTrace` before AI calls or DB writes.
4. **`collector/` — Standalone local server:** Must remain completely excluded from the Next.js / Vercel production bundle.

## Branching & Commit Convention

- Branch off **`develop`** using `feat/<short-name>` or `fix/<short-name>` (never commit directly to `main`).
- Use [Conventional Commits](https://www.conventionalcommits.org/): e.g. `feat(core): ...`, `fix(security): ...`, `test(core): ...`, `docs: ...`.

## Required Quality Gates

Before opening a pull request, ensure all 5 checks exit `0`:

```bash
npm run lint
npx tsc --noEmit
npm run typecheck:collector
npm test
npm run build
```

For bug fixes and security hardening, always include focused regression tests in `tests/`.
