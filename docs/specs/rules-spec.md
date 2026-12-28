# Spec Bước 05 — Rule Engine (`src/lib/core/rules.ts`)

> Ranh giới: Pure TypeScript trong `src/lib/core/`, chỉ `import type` từ `./types`. Xác định 100% (deterministic), không mutate đầu vào.

## 1. Function Contract & Config
- `RULES_CONFIG`:
  - `nPlusOneMinCount: 5`, `nPlusOneMinDurationMs: 100`
  - `duplicateMinCount: 3`, `duplicateWindowMs: 2000`
  - `heavyPayloadBytes: 300 * 1024` (`307,200` bytes)
  - `slowServerTtfbMs: 500`
- `normalizeSqlTemplate(sql: string): string` — chuẩn hóa khoảng trắng và thay literal số, chuỗi `'...'`, placeholder `$1` thành `?`.
- `runRules(spans: TraceSpan[], plan?: PlanNode): Finding[]` — chạy Luật 1–3 trên `spans` (giữ tham số tùy chọn `plan` để nối Luật 4 ở Bước 9); sắp xếp kết quả theo mức độ ưu tiên `critical` → `warning` → `info`.

## 2. Quy tắc 3 Luật (Phase 1)
1. **Luật 1 — `N_PLUS_ONE_SQL` (`critical`):**
   - Trong từng `span`, gom `sqlSpans` theo `normalizeSqlTemplate(template)`, cộng dồn `count` và `durationMs`.
   - Nếu `count >= 5` VÀ `totalDurationMs >= 100` → phát sinh `Finding` (`critical`, kèm `sampleSql`).
2. **Luật 2 — `DUPLICATE_CALL` (`warning`):**
   - Gom theo `method + pathname` (bỏ `?query` và `#hash`).
   - Dùng cửa sổ trượt `2,000 ms` theo `startMs`: nếu có `>= 3` lần gọi trong cùng cửa sổ → phát sinh 1 `Finding` (`warning`) cho endpoint đó.
3. **Luật 3 — `HEAVY_PAYLOAD` & `SLOW_SERVER` (`warning`):**
   - `payloadBytes > 307,200` → `HEAVY_PAYLOAD` (`warning`).
   - `timings.ttfbMs > 500` → `SLOW_SERVER` (`warning`).

## 3. Edge Cases bắt buộc có Unit Test (`tests/rules.test.ts`)
1. **N+1 biên ngưỡng:** 4 lần lặp (hoặc 5 lần nhưng tổng `99ms`) → KHÔNG báo; 5 lần và `>= 100ms` (cả dạng 5 `SqlSpan` rời với giá trị literal khác nhau lẫn dạng gộp sẵn `count: 50`) → báo `N_PLUS_ONE_SQL` (`critical`).
2. **Duplicate Call:** 3 lần gọi cùng `method + pathname` (dù `?query` khác nhau) trong `<= 2,000ms` → báo `DUPLICATE_CALL`; 3 lần nhưng giãn cách ngoài cửa sổ `2,000ms` (hoặc khác `method`) → KHÔNG báo.
3. **Heavy Payload & Slow Server biên ngưỡng:** đúng `307,200` bytes / `500ms` → KHÔNG báo; `307,201` bytes / `501ms` → báo `warning`.
4. **Immutability & mảng rỗng:** `runRules([])` → `[]`; không mutate mảng `spans` đầu vào.
5. **Tích hợp pipeline thật:** `parseHar(slow-ecommerce.har)` → `redactTrace` → `runRules` phát hiện đúng **3 lỗi**: `SLOW_SERVER` (`GET /orders`), `DUPLICATE_CALL` (`POST /api/analytics`), `HEAVY_PAYLOAD` (`GET /api/products/export`).

## 4. Tiêu chí Done
- `src/lib/core/rules.ts` pure TS, chỉ `import type` từ `./types`.
- `npx.cmd tsc --noEmit` exit `0` và `npx.cmd vitest run` pass toàn bộ `tests/rules.test.ts`.
