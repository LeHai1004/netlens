# NetLens Architecture & Flow Diagrams (Mermaid)

> 5 sơ đồ Mermaid bám sát `docs/references/netlens-blueprint.md` (v1.0).

## 1. Kiến trúc tổng thể (Luồng A Public Vercel vs Luồng B Local Live Stream)

```mermaid
flowchart TB
    subgraph FlowA["Luồng A — Public Analyzer (Vercel + Trình duyệt)"]
        User["Người dùng / Recruiter"] -->|"Thả .har / dán EXPLAIN"| Browser["Browser Main Thread (React UI)"]
        Browser <-->|"postMessage"| Worker["Web Worker (analyze.worker.ts)"]
        Worker --> Core["src/lib/core/ (parse -> redact -> rules -> summarize)"]
        Browser -->|"POST /api/analyze (<= 8 KB)"| ApiAnalyze["API /api/analyze (Zod + Redis RL)"]
        ApiAnalyze --> AI["AI Adapter (Gemini / Groq / OpenRouter)"]
        Browser -->|"POST /api/snapshots (<= 512 KB)"| ApiSnap["API /api/snapshots (Zod + Re-scan lần 2)"]
        ApiSnap --> PG[("PostgreSQL (bảng snapshots)")]
        ApiAnalyze --> Redis[("Upstash Redis (rate-limit)")]
        ApiSnap --> Redis
        SharedUser["Người xem link /s/[id]"] -->|"GET /api/snapshots/[id]"| PG
    end

    subgraph FlowB["Luồng B — Local Live Stream (CHỈ máy cá nhân, không deploy Vercel)"]
        DevApp["App đang dev (Next.js / Flask / ASP.NET)"] -->|"POST /api/ingest (no secrets)"| Collector["collector/server.ts (localhost:3001)"]
        Collector --> Ring["RAM Ring Buffer (tối đa 200 event)"]
        LocalUI["UI Local Live Stream (mở trên localhost)"] -->|"GET /api/events (polling 1.5s)"| Collector
    end
```

## 2. Pipeline nén ngữ cảnh (~20 MB → ~180 tokens)

```mermaid
flowchart LR
    Raw["Raw .har (~20 MB)\n(nhiều headers, body ảnh/JS/HTML)"] --> Parser["har-parser.ts\n(bỏ body nặng -> TraceSpan[])"]
    Parser --> Redactor["redactor.ts\n(5 rule che JWT/Cookie/API key/Email/Query)"]
    Redactor --> Rules["rules.ts\n(Rule Engine: N+1, Duplicate, Payload, Slow, Seq Scan)"]
    Rules --> Summary["summarize.ts\n(nén lỗi -> CompactAISummary)"]
    Summary --> AI["AI Adapter\n(~180 tokens gửi LLM)"]
```

## 3. Sequence / User Flow (Nạp file → Before/After → AI → Share Snapshot)

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant UI as Browser UI (Next.js)
    participant W as Web Worker (lib/core)
    participant API as Next.js API Routes
    participant R as Upstash Redis
    participant AI as AI Adapter (LLM)
    participant DB as PostgreSQL (snapshots)

    U->>UI: Kéo thả .har hoặc dán JSON EXPLAIN
    UI->>W: Chuyển raw JSON sang background thread
    W-->>W: parse -> redactTrace -> runRules
    W-->>UI: TraceSpan[] sạch + redactedCount động + Finding[]
    UI-->>U: Hiện bảng Before vs After, Waterfall & cây SQL (0 API call)

    opt Người dùng bấm "Explain with AI"
        UI->>API: POST /api/analyze (CompactAISummary <= 8 KB)
        API->>R: Kiểm tra rate-limit (sha256 IP)
        R-->>API: Hợp lệ (dưới ngưỡng)
        API->>AI: Gửi prompt nén (~180 tokens)
        AI-->>API: JSON { rootCause, impact, suggestedFix, codeSnippet }
        API-->>UI: Kết quả đã validate Zod
    end

    opt Người dùng bấm "Share Safe Snapshot"
        UI->>API: POST /api/snapshots (payload sạch <= 512 KB)
        API->>API: Zod validate + Redactor re-scan lần 2
        API->>DB: INSERT snapshots (nanoid(10), delete_token_hash, expires_at)
        DB-->>API: OK
        API-->>UI: { id, shareUrl: "/s/[id]", deleteToken }
        UI-->>U: Lưu deleteToken vào localStorage & hiện link chia sẻ
    end
```

## 4. Waterfall minh họa `GET /orders` (1,240ms — TTFB 1,198ms do lỗi N+1)

```mermaid
xychart-beta
    title "Breakdown GET /orders (Tổng 1,240ms — TTFB chiếm 96.6%)"
    x-axis ["DNS + Connect (~24ms)", "TTFB / Server + 51 SQL (~1,198ms)", "Download (~18ms)"]
    y-axis "Thời gian (ms)" 0 --> 1300
    bar [24, 1198, 18]
```

> **Ghi chú N+1:** Trong `1,198ms` TTFB có `1,152ms` đến từ vòng lặp chạy 50 câu `SELECT name FROM customers WHERE id = $1` rời rạc sau 1 câu lấy danh sách đơn hàng (`sqlCount: 51`). Gom thành `JOIN` hoặc `WHERE id = ANY($1)` giúp giảm xuống dưới `50ms`.

## 5. Lộ trình 4 Phase

```mermaid
flowchart LR
    P1["Phase 1 (Tuần 1–2)\nCore HAR & Redactor\n• types.ts & samples\n• har-parser + redactor + rules (1-3)\n• Web Worker + Tab 1 Before/After\n• Vitest xanh (feat/core-har)"]
    P2["Phase 2 (Tuần 3)\nVisualizers\n• Tab 2 Waterfall & 4 KPI\n• explain-parser + Rule 4\n• Tab 3 SQL EXPLAIN React Flow\n• (feat/visualizers)"]
    P3["Phase 3 (Tuần 4)\nAI, DB & Public MVP\n• summarize + AI Adapter\n• /api/analyze & /api/snapshots\n• Security Audit (Bước 13)\n• Deploy Vercel (main LIVE)"]
    P4["Phase 4 (Tuần 5+)\nLocal Live & Polish\n• collector/server.ts (:3001)\n• Local Live Stream UI\n• Middleware Next/Flask/ASP.NET\n• Extension, GIF demo & CV"]

    P1 --> P2 --> P3 --> P4
```

## 6. Bản đồ phụ thuộc giữa các Module (Module Dependency Graph)

```mermaid
flowchart TB
    subgraph ClientApp["Tầng Giao diện & Trình duyệt (src/)"]
        Pages["src/app/page.tsx & s/[id]/page.tsx (< 100 dòng)"]
        Hooks["src/hooks/* (useAnalyzerWorker, useLocalLiveStream)"]
        UI["src/components/{layout,import,waterfall,sql-tree,live}/*"]
        UIPrim["src/components/ui/* (Badge, CopyButton, Modal, StatusBanner)"]
        Worker["src/workers/analyze.worker.ts"]
    end

    subgraph ApiLayer["Tầng API Serverless (src/app/api/)"]
        ApiAnalyze["api/analyze/route.ts"]
        ApiSnap["api/snapshots/**/route.ts"]
        Valid["src/lib/validation.ts (Zod)"]
    end

    subgraph CoreLayer["Lõi Thuần — Pure TS (src/lib/core/)"]
        Types["types.ts"]
        HarP["har-parser.ts"]
        ExpP["explain-parser.ts"]
        Red["redactor.ts"]
        Rules["rules.ts"]
        Sum["summarize.ts"]
    end

    subgraph InfraLayer["Hạ tầng Server (src/lib/)"]
        AIAdapter["ai/adapter.ts & prompts.ts"]
        DB["db/client.ts & schema.ts (Drizzle)"]
        Redis["db/redis.ts (Upstash)"]
    end

    subgraph LocalOnly["Tách rời hoàn toàn (KHÔNG deploy Vercel)"]
        Collector["collector/server.ts (localhost:3001)"]
    end

    Pages --> Hooks
    Pages --> UI
    UI --> UIPrim
    UI --> Types
    Hooks --> Worker
    Hooks -.->|"fetch <= 8 KB / <= 512 KB"| ApiAnalyze
    Hooks -.->|"fetch"| ApiSnap
    Worker --> HarP
    Worker --> ExpP
    Worker --> Red
    Worker --> Rules
    Worker --> Sum

    ApiAnalyze --> Valid
    ApiAnalyze --> Redis
    ApiAnalyze --> AIAdapter
    ApiSnap --> Valid
    ApiSnap --> Red
    ApiSnap --> Redis
    ApiSnap --> DB

    HarP --> Types
    ExpP --> Types
    Red --> Types
    Rules --> Types
    Sum --> Types
    Collector -.->|"chỉ dùng type"| Types
```

> **Quy tắc 1 chiều:** `src/lib/core/` không bao giờ import React, Next.js, DB, Redis hay `fetch`; `src/components/` không query DB hay parse `.har` trên main thread; `collector/` tách khỏi bundle build Vercel.
