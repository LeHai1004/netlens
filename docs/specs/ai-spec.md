# Spec Bước 11 — AI Summarize, Validation & Provider Adapter

## 1. Mục tiêu
Chuyển kết quả từ Rule Engine cục bộ (`Finding[]`) thành ngữ cảnh siêu gọn (`CompactAISummary`, ~180–300 tokens), ép kiểu đầu vào/đầu ra bằng Zod, và gọi AI Provider qua 1 interface thống nhất cho Vercel Production.

## 2. Ranh giới kiến trúc
- `src/lib/core/summarize.ts`: **Pure TypeScript** (chỉ `import type` từ `./types`). Cấm React, Next.js, DB, Redis, `fetch`.
- `src/lib/validation.ts`: Zod schema ở ranh giới API (`/api/analyze`, AI JSON output).
- `src/lib/ai/prompts.ts`: Xây dựng system/user prompt ngắn gọn, hỗ trợ `locale: 'en' | 'vi'`.
- `src/lib/ai/adapter.ts`: Bọc 3 provider qua `AI_PROVIDER` (`gemini` mặc định, `groq`, `openrouter`), chỉ chạy phía server.

## 3. Lượt 11A — `src/lib/core/summarize.ts`
- **Hằng số `SUMMARIZE_CONFIG`:**
  - `MAX_FINDINGS = 5`
  - `MAX_TARGET_CHARS = 120`
  - `MAX_SUMMARY_CHARS = 180`
  - `MAX_SAMPLE_SQL_CHARS = 200`
  - `MAX_METRICS_KEYS = 6`
- **Hàm `summarizeForAI({ kind, findings, totalDurationMs, requestCount }) -> CompactAISummary`:**
  - Immutable (không mutate mảng đầu vào).
  - Sắp xếp theo độ ưu tiên `critical > warning > info` (giữ nguyên thứ tự gốc khi cùng severity), lấy tối đa 5 lỗi.
  - Bỏ trường `id` thừa để tiết kiệm token; cắt ngắn `target`, `summary`, `sampleSql` nếu vượt ngưỡng; chỉ giữ tối đa 6 key số hữu hạn trong `metrics` (làm tròn tối đa 2 chữ số thập phân).
  - Chuẩn hóa `totalDurationMs` (>= 0, 1 chữ số thập phân) và `requestCount` (số nguyên >= 0).
- **Hàm `estimateTokenCount(summary)`:** Ước lượng nhanh số token (`Math.ceil(JSON.stringify(summary).length / 4)`).

## 4. Lượt 11B — Validation, Prompts & Adapter
- **Request schema (`/api/analyze`):** `{ summary: CompactAISummary, locale?: 'en' | 'vi' }` (tổng payload API <= 8 KB).
- **AI Output schema (Zod ép JSON):**
  ```ts
  {
    rootCause: string;
    impact: string;
    suggestedFix: string;
    codeSnippet?: string;
  }
  ```
- **Providers hỗ trợ (Vercel Free Tier friendly):**
  - `gemini` (mặc định, `gemini-2.5-flash`)
  - `groq` (OpenAI-compatible endpoint, vd `llama-3.3-70b-versatile`)
  - `openrouter` (OpenAI-compatible endpoint)
- **Xử lý lỗi:** Timeout rõ ràng, strip markdown code fence (` ```json ... ``` `) nếu LLM lỡ bọc, validate lại bằng Zod; lỗi mạng/HTTP/JSON hỏng trả về `AsyncResult` lỗi có mã chuẩn để Route Handler trả `502`.
