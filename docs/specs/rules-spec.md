# Spec Bước 05 — Rule Engine (`src/lib/core/rules.ts`)

> Ranh giới: Pure TypeScript trong `src/lib/core/`, chỉ `import type` từ `./types`. Xác định 100% (deterministic), không mutate đầu vào.

## 1. Function Contract & Config
- `RULES_CONFIG`:
  - `nPlusOneMinCount: 5`, `nPlusOneCriticalCount: 20`, `nPlusOneMinDurationMs: 100`, `nPlusOneCriticalSpanDurationMs: 300`
  - `duplicateMinCount: 3`, `duplicateWindowMs: 2000`
  - `heavyPayloadBytes: 300 * 1024` (`307,200` bytes)
  - `slowServerTtfbMs: 500`
  - `seqScanMinTimeRatio: 0.3`, `seqScanMinRowsRemoved: 1000`
  - `seqScanWarnTimeRatio: 0.5`, `seqScanWarnMinRowsRemoved: 100`
  - `rowEstMismatchFactor: 10`
- `normalizeSqlTemplate(sql: string): string` — chuẩn hóa khoảng trắng, bỏ dấu `;` cuối, thay literal chuỗi `'...'`, số, placeholder PostgreSQL (`$1`), SQL Server (`@p0`), named (`:id`) thành `?`, và gom `IN (?, ?, ...)` thành `IN (?)`.
- `runRules(spans: TraceSpan[], plan?: PlanNode): Finding[]` — chạy Luật 1–4 trên `spans` / `plan`; sắp xếp kết quả theo mức độ ưu tiên `critical` → `warning` → `info`.

## 2. Quy tắc 4 Luật (2 tầng cho cả dev local lẫn production)
1. **Luật 1 — `N_PLUS_ONE_SQL` (`critical` / `warning`):**
   - Trong từng `span`, gom `sqlSpans` theo `normalizeSqlTemplate(template)`, bỏ qua lệnh điều khiển/giao dịch vô hại (`BEGIN`, `COMMIT`, `ROLLBACK`, `SAVEPOINT`, `RELEASE`, `PRAGMA`, `SET ...`, `SELECT 1`, `DEALLOCATE`).
   - Cộng dồn `count` và `durationMs`. Nếu `count >= 5`:
     - **`critical`:** khi `totalDurationMs >= 100` **HOẶC** `count >= 20` **HOẶC** `span.durationMs >= 300`.
     - **`warning`:** khi `count >= 5` nhưng chưa chạm ngưỡng `critical` (bắt sớm lỗi N+1 ngay trên DB local ít dòng hoặc ORM logger trả `0ms`), luôn kèm `sampleSql` chuẩn hóa.
2. **Luật 2 — `DUPLICATE_CALL` (`warning`):**
   - Gom theo `method + pathname` (bỏ `?query` và `#hash`).
   - Dùng cửa sổ trượt `2,000 ms` theo `startMs`: nếu có `>= 3` lần gọi trong cùng cửa sổ → phát sinh 1 `Finding` (`warning`) cho endpoint đó.
3. **Luật 3 — `HEAVY_PAYLOAD` & `SLOW_SERVER` (`warning`):**
   - `payloadBytes > 307,200` → `HEAVY_PAYLOAD` (`warning`).
   - `timings.ttfbMs > 500` → `SLOW_SERVER` (`warning`).
4. **Luật 4 — `SEQ_SCAN_HEAVY` (`critical` / `warning`) & `ROW_EST_MISMATCH` (`warning`):**
   - Full table scan (`Seq Scan`, `Parallel Seq Scan`, `Table Scan`, `Clustered Index Scan`, `Full Table Scan (ALL)`, `Full Index Scan (index)`):
     - **`critical`:** chiếm `>= 30%` thời gian/cost gốc **VÀ** `rowsRemoved > 1,000`.
     - **`warning`:** chiếm `>= 50%` thời gian/cost gốc **VÀ** `rowsRemoved >= 100` (bắt sớm thiếu Index trên bảng dev cỡ nhỏ, tránh báo giả bảng siêu nhỏ `< 100` dòng nơi Planner cố tình chọn Seq Scan).
   - `ROW_EST_MISMATCH` (`warning`): lệch ước lượng dòng `>= 10x` (chống chia 0 khi `estRows/actualRows = 0`).

## 3. Edge Cases bắt buộc có Unit Test (`tests/rules.test.ts`)
1. **N+1 đa mức & đa DB:**
   - 4 lần lặp → KHÔNG báo.
   - 5 lần lặp với `totalDurationMs < 100` (kể cả `0ms` như SQLite/Drizzle logger) và `span.durationMs < 300` → báo `N_PLUS_ONE_SQL` (`warning`) kèm `sampleSql`.
   - 5 lần lặp với `totalDurationMs >= 100`, hoặc `span.durationMs >= 300`, hoặc `count >= 20` (dù `0ms`) → báo `N_PLUS_ONE_SQL` (`critical`).
   - Lệnh giao dịch/hệ thống (`BEGIN`, `COMMIT`, `PRAGMA ...`, `SELECT 1`) lặp `>= 5` lần → KHÔNG báo giả.
   - `normalizeSqlTemplate` chuẩn hóa tốt `$1`, `@p0`, `:id`, `'...'`, số, `;` cuối và `IN (?, ?, ?)`.
2. **Duplicate Call:** 3 lần gọi cùng `method + pathname` (dù `?query` khác nhau) trong `<= 2,000ms` → báo `DUPLICATE_CALL`; 3 lần nhưng giãn cách ngoài cửa sổ `2,000ms` (hoặc khác `method`) → KHÔNG báo.
3. **Heavy Payload & Slow Server biên ngưỡng:** đúng `307,200` bytes / `500ms` → KHÔNG báo; `307,201` bytes / `501ms` → báo `warning`.
4. **Seq Scan 2 tầng:** `< 100` dòng bị loại → KHÔNG báo; `100–1,000` dòng và chiếm `>= 50%` → `warning`; `> 1,000` dòng và chiếm `>= 30%` → `critical`.
5. **Immutability & mảng rỗng:** `runRules([])` → `[]`; không mutate mảng `spans` đầu vào.
6. **Tích hợp pipeline thật:** `parseHar(slow-ecommerce.har)` → `redactTrace` → `runRules` phát hiện đúng **3 lỗi**; các mẫu PostgreSQL, SQL Server `.sqlplan`, MySQL JSON đều bắt đúng Luật 4.

## 4. Tiêu chí Done
- `src/lib/core/rules.ts` pure TS, chỉ `import type` từ `./types`.
- `npx.cmd tsc --noEmit` exit `0` và `npx.cmd vitest run` pass toàn bộ `tests/rules.test.ts`.
