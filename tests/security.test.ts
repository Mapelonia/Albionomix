import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/server/queries/rate-limit", () => ({ rateLimitHit: vi.fn(), rateLimitPeek: vi.fn(), rateLimitReset: vi.fn() }));

import { emailKey, ipFromHeaders, POLICY } from "@/server/security/limits";

describe("security helpers", () => {
  it("normalizes email keys and never stores the address", () => {
    expect(emailKey(" User@Example.com ")).toBe(emailKey("user@example.com"));
    expect(emailKey("a@b.c")).not.toContain("a@b.c");
  });
  it("prefers the Vercel forwarded address and takes the first hop", () => {
    const h = new Headers({ "x-vercel-forwarded-for": "1.2.3.4, 5.6.7.8", "x-forwarded-for": "9.9.9.9" });
    expect(ipFromHeaders(h)).toBe("1.2.3.4");
    expect(ipFromHeaders(new Headers())).toBe("unknown");
  });
  it("has the documented limits", () => {
    expect(POLICY.loginFailuresPerEmail.limit).toBe(5);
    expect(POLICY.registerPerIp.limit).toBe(10);
  });
});
