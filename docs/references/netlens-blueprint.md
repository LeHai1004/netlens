# NetLens Blueprint (v1.0)

> Bản biên tập Markdown gọn gàng từ `docs/references/NetLens_Tai_Lieu_Thiet_Ke_Va_Lo_Trinh.docx` (giữ nguyên file `.docx` gốc làm bản lưu trữ).

## 1. Tổng quan & Công thức thiết kế cốt lõi
- **Bài toán:** Trình gỡ lỗi file `.har` (Chrome DevTools) và kế hoạch thực thi SQL `EXPLAIN ANALYZE` (PostgreSQL) ưu tiên xử lý cục bộ trên trình duyệt (**Local-First Observability**).
- **Công thức thiết kế:** **70% Engine xác định** (parse cấu trúc, lọc bí mật tại trình duyệt, thuật toán bắt N+1 / Duplicate / Payload nặng / Seq Scan) + **30% AI suy luận** (chỉ đọc ~180 tokens tóm tắt lỗi đã lọc sạch để giải thích nguyên nhân gốc & gợi ý sửa code).
- **Vì sao không phải AI Wrapper:**
  1. Không dán log thật chứa Cookie / `Authorization: Bearer ...` / Session ID lên chatbot — NetLens che ngay tại trình duyệt kèm bảng đối chiếu `Before vs After`.
  2. File `.har` nặng 10–30 MB vượt ngữ cảnh chatbot — NetLens parse bằng Web Worker và vẽ Waterfall + cây SQL tương tác.
  3. Giảm >95% token gửi AI (~180 tokens/lần), giữ chi phí API gần như bằng 0.
- **Hai chế độ hoạt động:**
  - **Public Analyzer (Vercel):** Kéo thả `.har`, dán JSON `EXPLAIN`, hoặc bấm *Load Sample*. Xử lý 100% ở trình duyệt; PostgreSQL chỉ lưu Snapshot sạch khi chia sẻ.
  - **Local Live Stream (Máy cá nhân):** Gắn middleware dev gửi log live về `http://localhost:3001` (RAM ring buffer 200 event, polling 1.5s). Không deploy lên Vercel.

## 2. Ba lỗi lệch logic từ bản Figma Make cần sửa khi code thật
1. **Nhãn `slow-ecommerce.har Sample` dính cứng ở Tab 3 (SQL EXPLAIN Tree):** File `.har` từ F12 KHÔNG chứa kế hoạch thực thi PostgreSQL. Nếu người dùng mới nạp `.har` mà chuyển sang Tab 3 thì phải hiện ô dán JSON `EXPLAIN` riêng (kèm nút *Load Sample: Slow SQL EXPLAIN*).
2. **Con số `14 sensitive fields redacted` vs `View all 16 fields` bị fix cứng:** Demo chỉ hiện 7 dòng (5 dòng bị che). Khi code thật, mọi số đếm phải tính động từ kết quả hàm `redactTrace()`.
3. **CORS & Mixed Content ở `Local Live Stream`:** Trình duyệt chặn `https://netlens.vercel.app` gọi thẳng về `http://localhost:3001`. Khi code thật, Live Stream chỉ chạy trực tiếp khi mở NetLens ở `localhost`; trên bản Vercel hiển thị chế độ Demo + hướng dẫn chạy `collector/` cục bộ.

## 3. Tech Stack
| Tầng | Công nghệ | Vai trò |
| :--- | :--- | :--- |
| Khung web & API | Next.js (App Router) + TypeScript strict | UI + Route Handlers (`/api/*`) chung 1 repo |
| Giao diện | Tailwind CSS + Lucide Icons | Dark developer UI theo tham khảo `figma-ui/` |
| Chạy nền trình duyệt | Web Worker (`src/workers/analyze.worker.ts`) | Parse file `.har` lớn & regex ẩn danh ngoài main thread |
| Biểu đồ & Cây | HTML/CSS thuần + React Flow (`@xyflow/react`) | Waterfall bằng div %; cây SQL EXPLAIN pan/zoom bằng React Flow |
| Lõi phân tích | Pure TypeScript (`src/lib/core/`) | Parser, Redactor, Rule Engine, Summarize — độc lập React/Next/DB |
| Validate & Test | Zod + Vitest | Chặn JSON rác, ép AI structured output; unit test lõi siêu nhanh |
| Cơ sở dữ liệu | PostgreSQL (Neon/Supabase) + Drizzle ORM | Lưu duy nhất bảng `snapshots` (dùng JSONB) |
| Chống spam | Upstash Redis (serverless HTTP) | Rate limit `/api/analyze` & `/api/snapshots` theo hash IP |
| Lớp AI | AI Adapter (`src/lib/ai/adapter.ts`) | 1 interface chung bọc Gemini / Groq / OpenRouter |
| Deploy & Local | Vercel + GitHub (`main`/`develop`); `collector/` riêng | Public MVP trên Vercel; Local Live Stream chạy bằng Node/tsx |

### Dùng có sẵn vs Tự tạo
- **Dùng có sẵn:** Đọc file, `JSON.parse`, Web Worker, `fetch`, SHA-256 (`crypto.subtle`/Node), Zod, `nanoid`, React Flow, Lucide, Drizzle, Upstash Redis, Vitest.
- **Tự tạo (lõi giá trị):** `har-parser.ts`, `explain-parser.ts`, `redactor.ts`, `rules.ts`, `summarize.ts` + `prompts.ts`.

## 4. Ranh giới thư mục & Function Contract
```text
src/
├── app/
│   ├── page.tsx                  # Trang chính (Public Analyzer / Local Live Stream)
│   ├── s/[id]/page.tsx           # Trang xem snapshot read-only
│   └── api/
│       ├── analyze/route.ts      # POST: CompactAISummary -> Redis -> AI Adapter
│       └── snapshots/
│           ├── route.ts          # POST: re-scan lần 2 + lưu snapshot -> /s/[id]
│           └── [id]/route.ts     # GET: đọc snapshot | DELETE: xóa bằng deleteToken
├── components/                   # CHỈ render UI (layout, import, waterfall, sql-tree, live)
├── workers/
│   └── analyze.worker.ts         # Web Worker: parse -> redact -> rules
├── lib/
│   ├── core/                     # Pure TS (types, har-parser, explain-parser, redactor, rules, summarize)
│   ├── ai/                       # adapter.ts, prompts.ts
│   ├── db/                       # client.ts, schema.ts, redis.ts
│   └── validation.ts             # Zod schemas ở ranh giới API
└── samples/                      # slow-ecommerce.har, slow-query-explain.json
tests/                            # Unit test Vitest cho lib/core
collector/server.ts               # Local Live Stream (localhost:3001 — KHÔNG deploy Vercel)
docs/                             # Spec ngắn, HANDOFF, tiến độ, references
```

### Quy tắc ranh giới
| Thư mục | Được phép import | TUYỆT ĐỐI cấm |
| :--- | :--- | :--- |
| `src/lib/core/` | Pure TypeScript & utility nội bộ | React, Next.js, DB, Redis, `fetch` |
| `src/components/` | `types.ts`, React, icon, gọi Worker/API | Query DB trực tiếp, đọc AI key, parse `.har` trên main thread |
| `src/app/api/` | `validation.ts`, `lib/core`, `lib/db`, `lib/ai` | Nhận raw `.har` nặng hoặc chứa mật khẩu chưa lọc |
| `collector/` | Node/tsx HTTP server + `types.ts` | Import vào bundle build của Vercel |

### Function Contract lõi (`src/lib/core/`)
| Hàm | Input | Output | Loại hàm |
| :--- | :--- | :--- | :--- |
| `parseHar(rawJson)` | `unknown` | `AsyncResult<TraceSpan[], ParseError>` | Pure |
| `parseExplain(rawJson)` | `unknown` | `AsyncResult<PlanNode, ParseError>` | Pure (đệ quy) |
| `redactTrace(spans, rules)` | `TraceSpan[], RedactionRules` | `{ sanitized, redactedCount, diffPreview }` | Pure (immutable) |
| `runRules(spans, plan?)` | `TraceSpan[], PlanNode?` | `Finding[]` | Pure (xác định 100%) |
| `summarizeForAI(findings)` | `Finding[]` + metadata rút gọn | `CompactAISummary` (tối đa ~300 tokens) | Pure |

## 5. Đặc tả 5 API Endpoint & Bảo mật
> Các thao tác parse `.har`, parse `EXPLAIN`, redact `Before vs After`, chạy Rule Engine, tính 4 KPI, lọc Waterfall và vẽ cây SQL đều **0 API call lên server**.

| Endpoint | Method | Chế độ | Đầu vào → Đầu ra & Guard | Mã lỗi |
| :--- | :--- | :--- | :--- | :--- |
| `/api/analyze` | POST | Public (Vercel) | `CompactAISummary` (≤ 8 KB) → Zod → Redis rate-limit → AI Adapter → `{ rootCause, impact, suggestedFix, codeSnippet }` | 400, 413, 429, 502 |
| `/api/snapshots` | POST | Public (Vercel) | `sanitizedSnapshot` (≤ 512 KB) → Zod → re-scan Redactor lần 2 → PostgreSQL (`expires_at` +14 ngày) → `{ id, shareUrl, deleteToken }` | 400, 413, 429 |
| `/api/snapshots/[id]` | GET / DELETE | Public (Vercel) | GET: trả bản sạch + `ai_result` cache. DELETE: so khớp `sha256(deleteToken)` | 403, 404 |
| `/api/ingest` | POST | CHỈ Local (:3001) | `{ method, route, status, durationMs, sqlLogs[] }` → RAM ring buffer max 200 event | 400 |
| `/api/events` | GET | CHỈ Local (:3001) | UI polling mỗi 1.5s lấy event mới kèm cờ N+1 | 200 |

### Zero-Auth MVP & Phòng thủ 5 lớp (Defense in Depth)
- Không làm Login/Register. Quyền xem bằng Capability URL `nanoid(10)` (`/s/[id]`). Quyền xóa bằng `deleteToken` trả về lưu `localStorage`, DB chỉ lưu `delete_token_hash` (SHA-256).
- **Lớp 1:** Client-Side Redaction trong Web Worker.
- **Lớp 2:** Server-Side Re-scan bắt buộc trước khi ghi PostgreSQL ở `POST /api/snapshots`.
- **Lớp 3:** Schema & Size Guard (`.har` client ≤ 30 MB, `/api/analyze` ≤ 8 KB, `/api/snapshots` ≤ 512 KB).
- **Lớp 4:** Rate Limiting bằng Upstash Redis theo `sha256(ip + salt)`.
- **Lớp 5:** Non-Sequential ID (`nanoid(10)`) + Auto-Expiry (`expires_at > NOW()`).

### Chiến lược lưu trữ theo vòng đời
| Nơi lưu trữ | Được phép chứa | TTL | TUYỆT ĐỐI KHÔNG LƯU |
| :--- | :--- | :--- | :--- |
| RAM trình duyệt | Raw `.har` / JSON gốc, diff Before vs After | Reload/đóng tab là mất | — |
| PostgreSQL (`snapshots`) | Metadata đã che, timing, SQL template, `summary_stats`, `ai_result` | 7–30 ngày (`expires_at`) | Raw `.har`, Cookie, JWT/Bearer, API Key, PII, email thật |
| Upstash Redis | Counter `rl:analyze:<sha256(ip)>` | 60s – 24h | IP thô, nội dung trace |
| RAM `collector/` (Local) | Ring buffer tối đa 200 request gần nhất | Tắt terminal là sạch | Mật khẩu / secret header |

## 6. Schema bảng `snapshots` (PostgreSQL)
```sql
CREATE TABLE snapshots (
  id                TEXT PRIMARY KEY,               -- nanoid(10), không dùng SERIAL
  kind              TEXT NOT NULL CHECK (kind IN ('har', 'explain')),
  title             TEXT NOT NULL,                  -- vd: 'slow-ecommerce.har' (tối đa 120 ký tự)
  summary_stats     JSONB NOT NULL,                 -- { totalDurationMs, requestCount, flaggedCount, redactedCount }
  payload_json      JSONB NOT NULL,                 -- mảng spans hoặc PlanNode ĐÃ CHE BÍ MẬT
  ai_result         JSONB,                          -- cache câu trả lời AI (null nếu chưa chạy)
  delete_token_hash TEXT,                           -- SHA-256 của deleteToken để chủ nhân tự xóa
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at        TIMESTAMPTZ NOT NULL            -- mặc định NOW() + INTERVAL '14 days'
);

CREATE INDEX idx_snapshots_expires_at ON snapshots (expires_at);
```

## 7. Thuật toán cốt lõi
### 5 Rule của Redactor (`src/lib/core/redactor.ts`)
Quét đệ quy URL query, HTTP headers và field JSON nhẹ (immutable, đếm động theo rule đang bật):
| Rule | Dấu hiệu nhận diện | Chuỗi thay thế |
| :--- | :--- | :--- |
| 1. JWT / Bearer | Header `authorization` hoặc `/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/` | `<REDACTED_JWT>` |
| 2. Cookies | Header `cookie`, `set-cookie` | `<REDACTED_COOKIE>` |
| 3. API Keys | Header `x-api-key`, `x-auth-token` hoặc tiền tố `sk_live_`, `AIza`, `ghp_`... | `<REDACTED_API_KEY>` |
| 4. Emails / Phones | Regex email chuẩn & SĐT VN/quốc tế (`0[35789]\d{8}`, `+84...`) | `<REDACTED_EMAIL>` / `<REDACTED_PHONE>` |
| 5. Query Params | Param chứa `token`, `session`, `sig`, `key`, `secret`, `password`, `code` | `<REDACTED_QUERY>` |

### 4 Rule của Rule Engine (`src/lib/core/rules.ts`)
Gom ngưỡng vào hằng số `RULES_CONFIG`:
1. **Classic N+1 Query Pattern:** Chuẩn hóa SQL (thay literal thành `?`). Nếu 1 request chạy cùng 1 template SQL `>= 5` lần VÀ tổng thời gian `>= 100ms` → `CRITICAL` (`N_PLUS_ONE_SQL`).
2. **Duplicate HTTP Calls (từ `.har`):** Nhóm theo `(method + route)` trong cửa sổ `2,000ms`. Nếu xuất hiện `>= 3` lần liên tiếp → `WARNING` (`DUPLICATE_CALL`).
3. **Heavy Payload & Slow Server (từ `.har`):** `responseSize > 300 KB` → `WARNING` (`HEAVY_PAYLOAD`); `TTFB (timings.wait) > 500ms` → `SLOW_SERVER`.
4. **SQL EXPLAIN Bottlenecks (đệ quy `PlanNode`):**
   - `Node Type = 'Seq Scan'` AND `actualTime >= 30%` tổng thời gian AND `rowsRemovedByFilter > 1000` → `CRITICAL` (`SEQ_SCAN_HEAVY`).
   - `max(actualRows / estRows, estRows / actualRows) >= 10` (xử lý `estRows = 0` tránh chia cho 0) → `WARNING` (`ROW_EST_MISMATCH`).

## 8. Lộ trình 4 Phase & Checklist test biên
- **Phase 1 (Tuần 1–2):** `types.ts`, 2 sample, `har-parser.ts`, `redactor.ts`, `rules.ts` (Luật 1–3), `analyze.worker.ts`, UI Tab 1 (Before vs After). Branch `feat/core-har` → `develop`.
- **Phase 2 (Tuần 3):** Tab 2 (KPI, Waterfall, Span Inspector), `explain-parser.ts` + Luật 4, Tab 3 React Flow (không dính nhãn `.har` cứng). Branch `feat/visualizers`.
- **Phase 3 (Tuần 4):** `summarize.ts`, `lib/ai/adapter.ts`, `/api/analyze`, `/api/snapshots`, PostgreSQL + Redis, `/s/[id]`, deploy Vercel. Merge `main` (LIVE MVP).
- **Phase 4 (Tuần 5+):** `collector/server.ts` (`localhost:3001`), UI Local Live Stream, middleware mẫu (Next.js / Flask / ASP.NET), bonus Chrome Extension, GIF demo & CV.

**Test biên bắt buộc:** JWT giả/Cookie nhiều cặp/email lồng JSON 3 tầng/`?token=abc&page=2`; file hỏng/thiếu timings/rỗng/>30 MB; SQL lặp 4 vs 5 lần & `estRows = 0`; `curl` bypass gửi token thô vào `/api/snapshots`; bắn 15 req liên tiếp `/api/analyze` ra `429`; đổi 1 ký tự `/s/[id]` ra `404`; xóa bằng `deleteToken` sai ra `403`.

## 9. Phụ lục: `types.ts` & Middleware Local mẫu
### A. Hợp đồng dữ liệu (`src/lib/core/types.ts`)
```ts
export type FindingSeverity = 'info' | 'warning' | 'critical';

export interface SqlSpan {
  template: string; // vd: "SELECT name FROM customers WHERE id = $1"
  durationMs: number;
  count: number;
}

export interface TraceSpan {
  id: string;
  method: string;
  route: string; // path đã cắt query nhạy cảm
  status: number;
  startMs: number;
  durationMs: number;
  payloadBytes: number;
  timings: { dnsMs: number; connectMs: number; ttfbMs: number; downloadMs: number };
  headers: Record<string, string>;
  sqlSpans: SqlSpan[]; // rỗng [] nếu chỉ đọc từ .har
}

export interface PlanNode {
  id: string;
  nodeType: string;
  relation?: string;
  actualTimeMs: number;
  estRows: number;
  actualRows: number;
  rowsRemoved?: number;
  bufferHits: number;
  diskReads: number;
  children: PlanNode[];
}

export interface Finding {
  id: string;
  ruleId:
    | 'N_PLUS_ONE_SQL'
    | 'DUPLICATE_CALL'
    | 'HEAVY_PAYLOAD'
    | 'SLOW_SERVER'
    | 'SEQ_SCAN_HEAVY'
    | 'ROW_EST_MISMATCH';
  severity: FindingSeverity;
  target: string;
  summary: string;
  metrics: Record<string, number>;
  sampleSql?: string;
}

export interface RedactionRules {
  jwtBearer: boolean;
  cookies: boolean;
  apiKeys: boolean;
  emailsPhones: boolean;
  queryParams: boolean;
}

export type AsyncResult<T, E = string> = { ok: true; data: T } | { ok: false; error: E };
```

### B. Middleware Local Live Stream (`http://localhost:3001`)
> Lưu ý: chỉ bật ở DEV, tuyệt đối không gửi `Authorization`/`Cookie`. Để bắt đủ SQL N+1 cần gắn hook ORM/driver (Prisma, Drizzle logger, SQLAlchemy, EF Core `DbCommandInterceptor`).

#### 1) Next.js Route Handler Wrapper
```ts
export function withNetLens(handler: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    if (process.env.NODE_ENV !== 'development' || !process.env.NETLENS_URL) {
      return handler(req);
    }
    const start = performance.now();
    const res = await handler(req);
    const durationMs = Math.round(performance.now() - start);
    const url = new URL(req.url);
    void fetch(`${process.env.NETLENS_URL}/api/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        method: req.method,
        route: url.pathname,
        status: res.status,
        durationMs,
        sqlLogs: [],
      }),
    }).catch(() => {});
    return res;
  };
}
```

#### 2) Flask / Python Hook
```python
import os, time, threading, requests
from flask import request, g

if os.getenv("NETLENS_ENABLED") == "true":
    @app.before_request
    def _netlens_start():
        g._nl_start = time.perf_counter()

    @app.after_request
    def _netlens_end(response):
        start = getattr(g, "_nl_start", None)
        if start is None or request.path.startswith("/static"):
            return response
        payload = {
            "method": request.method,
            "route": request.path,
            "status": response.status_code,
            "durationMs": round((time.perf_counter() - start) * 1000),
            "sqlLogs": getattr(g, "_nl_sql", []),
        }
        url = os.getenv("NETLENS_URL", "http://localhost:3001") + "/api/ingest"
        threading.Thread(target=lambda: _safe_post(url, payload), daemon=True).start()
        return response

def _safe_post(url, data):
    try:
        requests.post(url, json=data, timeout=0.5)
    except Exception:
        pass
```

#### 3) ASP.NET Core Middleware
```csharp
if (app.Environment.IsDevelopment() && Environment.GetEnvironmentVariable("NETLENS_ENABLED") == "true")
{
    var httpClient = new HttpClient { Timeout = TimeSpan.FromMilliseconds(500) };
    app.Use(async (context, next) =>
    {
        var sw = System.Diagnostics.Stopwatch.StartNew();
        await next();
        sw.Stop();
        var payload = new
        {
            method = context.Request.Method,
            route = context.Request.Path.Value ?? "/",
            status = context.Response.StatusCode,
            durationMs = sw.ElapsedMilliseconds,
            sqlLogs = Array.Empty<object>()
        };
        _ = Task.Run(async () =>
        {
            try { await httpClient.PostAsJsonAsync("http://localhost:3001/api/ingest", payload); }
            catch { /* bỏ qua khi collector chưa chạy */ }
        });
    });
}
```
