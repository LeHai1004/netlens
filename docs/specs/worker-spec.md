# Spec Bước 06 — Web Worker (`src/workers/analyze.worker.ts`)

> Ranh giới: Chạy toàn bộ pipeline `parseHar -> redactTrace -> runRules` ngoài main thread. Không có bất kỳ `fetch` hay gọi API server nào.

## 1. Giao thức Message (Request / Response)
- **Request (`WorkerRequest`):**
  - `{ type: 'ANALYZE_HAR'; requestId: number; rawText: string; rules: RedactionRules }`
  - `{ type: 'RE_REDACT'; requestId: number; rules: RedactionRules }`
  - `{ type: 'RESET'; requestId: number }`
- **Response (`WorkerResponse`):**
  - Thành công: `{ type: 'ANALYZE_SUCCESS'; requestId: number; data: WorkerAnalysisData }`
    - `WorkerAnalysisData`: `{ spans, redactedCount, diffPreview, findings, processingMs }`
  - Thất bại: `{ type: 'ANALYZE_ERROR'; requestId: number; error: ParseError }`

## 2. Hành vi & Tối ưu bộ nhớ
1. **`ANALYZE_HAR`:** Gọi `parseHar(rawText)` (chặn trần `30 MB`, JSON hỏng, schema sai, rỗng). Nếu hợp lệ → lưu `lastParsedSpans` trong RAM nội bộ của Worker → chạy `redactTrace(lastParsedSpans, rules)` → `runRules(sanitized)` → trả `ANALYZE_SUCCESS`.
2. **`RE_REDACT`:** Khi người dùng bật/tắt checkbox Redactor trên UI, Worker lấy `lastParsedSpans` có sẵn trong RAM chạy thẳng `redactTrace` + `runRules` trong vài ms (không parse lại file `.har`). Nếu chưa có `lastParsedSpans` → trả `ANALYZE_ERROR` (`EMPTY_INPUT`).
3. **`RESET`:** Xóa `lastParsedSpans = null` để giải phóng RAM trình duyệt.
4. **Hook `src/hooks/useAnalyzerWorker.ts`:**
   - Quản lý 4 trạng thái `idle | loading | success | error`.
   - Chặn `file.size > MAX_HAR_BYTES` trước khi đọc `file.text()`.
   - Dùng `requestId` bỏ qua phản hồi cũ nếu người dùng toggle nhanh liên tiếp; gọi `worker.terminate()` khi unmount.

## 3. Tiêu chí Done
- Export `createAnalyzeWorkerHandler()` để unit test `tests/analyze-worker.test.ts` kiểm chứng đầy đủ không cần browser.
- `npx.cmd tsc --noEmit`, `npx.cmd vitest run` và `npm.cmd run build` đều exit `0`.
