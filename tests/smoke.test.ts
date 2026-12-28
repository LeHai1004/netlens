import { describe, expect, it } from "vitest";
import { z } from "zod";

describe("NetLens setup smoke test", () => {
  it("runs Vitest and validates schemas with Zod", () => {
    const schema = z.object({ app: z.literal("netlens") });
    expect(schema.parse({ app: "netlens" })).toEqual({ app: "netlens" });
  });
});
