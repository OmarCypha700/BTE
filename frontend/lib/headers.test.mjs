import { describe, expect, it } from "vitest";

import { securityHeaders } from "./headers.mjs";

const policy = (development) => securityHeaders(development)[0].value;

describe("security headers", () => {
  it("allows eval only in development", () => {
    expect(policy(false)).not.toContain("unsafe-eval");
    expect(policy(true)).toContain("unsafe-eval");
  });

  it("refuses framing and other origins", () => {
    expect(policy(false)).toContain("frame-ancestors 'none'");
    expect(policy(false)).toContain("default-src 'self'");
  });
});
