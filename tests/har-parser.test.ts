import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MAX_HAR_BYTES, parseHar } from "@/lib/core/har-parser";

const sampleHarPath = path.resolve(
  __dirname,
  "../public/samples/slow-ecommerce.har"
);
const sampleHarText = readFileSync(sampleHarPath, "utf8");

describe("parseHar", () => {
  it("parses public/samples/slow-ecommerce.har into normalized TraceSpan[]", () => {
    const result = parseHar(sampleHarText);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data).toHaveLength(7);

    const ordersSpan = result.data[0];
    expect(ordersSpan.id).toBe("span-1");
    expect(ordersSpan.method).toBe("GET");
    expect(ordersSpan.route).toBe("/orders?page=1&token=demo_tok_abc123xyz");
    expect(ordersSpan.status).toBe(200);
    expect(ordersSpan.startMs).toBe(0);
    expect(ordersSpan.durationMs).toBe(1240);
    expect(ordersSpan.payloadBytes).toBe(18420);
    expect(ordersSpan.timings).toEqual({
      dnsMs: 18,
      connectMs: 32,
      ttfbMs: 1125,
      downloadMs: 34,
    });
    expect(ordersSpan.headers["authorization"]).toContain("Bearer eyJ");
    expect(ordersSpan.headers["cookie"]).toContain("session_id=demo_sess_987654");
    expect(ordersSpan.headers["x-api-key"]).toContain("sk_live_demo_");
    expect(ordersSpan.headers["set-cookie"]).toContain("csrf_token=demo_csrf_112233");
    expect(ordersSpan.sqlSpans).toEqual([]);

    const exportSpan = result.data.find((span) =>
      span.route.startsWith("/api/products/export")
    );
    expect(exportSpan).toBeDefined();
    expect(exportSpan?.payloadBytes).toBe(462848);
    expect(exportSpan?.route).toBe(
      "/api/products/export?format=json&session=demo_export_sid"
    );

    for (const span of result.data) {
      expect(span.sqlSpans).toEqual([]);
    }
  });

  it("produces identical output for JSON string and pre-parsed object inputs", () => {
    const fromString = parseHar(sampleHarText);
    const fromObject = parseHar(JSON.parse(sampleHarText));

    expect(fromString).toEqual(fromObject);
  });

  it("clamps negative (-1) or missing timings and falls back payloadBytes cleanly", () => {
    const result = parseHar({
      log: {
        entries: [
          {
            startedDateTime: "2026-12-28T02:00:00.000Z",
            time: -1,
            request: {
              method: "post",
              url: "https://api.example.com/v1/items",
              headers: [
                { name: "Content-Type", value: "application/json" },
                { name: "Cookie", value: "a=1" },
                { name: "cookie", value: "b=2" },
              ],
            },
            response: {
              status: 201,
              bodySize: 512,
              content: {},
            },
            timings: {
              dns: -1,
              connect: -1,
              wait: 120,
              receive: 30,
            },
          },
          {
            request: {
              url: "/relative/path?ok=1",
            },
            response: {},
          },
        ],
      },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data[0].method).toBe("POST");
    expect(result.data[0].timings).toEqual({
      dnsMs: 0,
      connectMs: 0,
      ttfbMs: 120,
      downloadMs: 30,
    });
    expect(result.data[0].durationMs).toBe(150);
    expect(result.data[0].payloadBytes).toBe(512);
    expect(result.data[0].headers["cookie"]).toBe("a=1; b=2");

    expect(result.data[1].method).toBe("GET");
    expect(result.data[1].route).toBe("/relative/path?ok=1");
    expect(result.data[1].status).toBe(0);
    expect(result.data[1].durationMs).toBe(0);
    expect(result.data[1].payloadBytes).toBe(0);
    expect(result.data[1].timings).toEqual({
      dnsMs: 0,
      connectMs: 0,
      ttfbMs: 0,
      downloadMs: 0,
    });
  });

  it("normalizes relative startMs from the earliest entry and sorts ascending", () => {
    const result = parseHar({
      log: {
        entries: [
          {
            startedDateTime: "2026-12-28T02:00:01.500Z",
            time: 50,
            request: { method: "GET", url: "https://shop.local/second" },
            response: { status: 200 },
          },
          {
            startedDateTime: "2026-12-28T02:00:01.000Z",
            time: 80,
            request: { method: "GET", url: "https://shop.local/first" },
            response: { status: 200 },
          },
        ],
      },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data.map((s) => s.route)).toEqual(["/first", "/second"]);
    expect(result.data.map((s) => s.startMs)).toEqual([0, 500]);
    expect(result.data.map((s) => s.id)).toEqual(["span-1", "span-2"]);
  });

  it("returns EMPTY_INPUT for empty, whitespace, null, undefined, or empty entries", () => {
    for (const input of ["", "   \n\t ", null, undefined, { log: { entries: [] } }]) {
      const result = parseHar(input);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe("EMPTY_INPUT");
      }
    }
  });

  it("returns INVALID_JSON for malformed JSON strings", () => {
    const result = parseHar('{"log": {"entries": [');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("INVALID_JSON");
    }
  });

  it("returns INVALID_SCHEMA for non-HAR structures or entries missing request.url", () => {
    const badInputs: unknown[] = [
      [],
      123,
      {},
      { log: {} },
      { log: { entries: "not-an-array" } },
      { log: { entries: [{ request: {} }] } },
    ];

    for (const input of badInputs) {
      const result = parseHar(input);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe("INVALID_SCHEMA");
      }
    }
  });

  it("returns TOO_LARGE when string input exceeds 30 MB", () => {
    const oversized = "a".repeat(MAX_HAR_BYTES + 1);
    const result = parseHar(oversized);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("TOO_LARGE");
    }
  });

  it("ignores prototype-polluting header names and avoids Object.prototype collisions", () => {
    const result = parseHar({
      log: {
        entries: [
          {
            startedDateTime: "2026-12-28T02:00:00.000Z",
            time: 10,
            request: {
              method: "GET",
              url: "https://shop.local/proto-check",
              headers: [
                { name: "constructor", value: "evil" },
                { name: "__proto__", value: "evil" },
                { name: "prototype", value: "evil" },
                { name: "toString", value: "custom-val" },
              ],
            },
            response: { status: 200, headers: [] },
          },
        ],
      },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const headers = result.data[0].headers;
    expect(Object.prototype.hasOwnProperty.call(headers, "constructor")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(headers, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(headers, "prototype")).toBe(false);
    expect(headers["tostring"]).toBe("custom-val");
  });
});
