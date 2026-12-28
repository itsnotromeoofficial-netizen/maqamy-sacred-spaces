import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { membershipActive } from "./affiliate";
import { affiliateFeeEndpoint, affiliateFeeRequestSchema } from "./checkout-policy";

describe("affiliate joining fee", () => {
  it("membership is current only before its end date", () => {
    const now = new Date("2026-12-28T00:00:00Z");
    assert.equal(membershipActive("2029-12-28T00:00:00Z", now), true);
    assert.equal(membershipActive("2026-12-27T00:00:00Z", now), false);
    assert.equal(membershipActive(null, now), false);
  });
  it("payment returns only to the affiliate page on a MAQAMY site", () => {
    assert.equal(affiliateFeeRequestSchema.safeParse({ returnUrl: "https://maqamy.co/affiliate?fee=done", environment: "live" }).success, true);
    assert.equal(affiliateFeeRequestSchema.safeParse({ returnUrl: "https://maqamy.co/cart", environment: "live" }).success, false);
    assert.equal(affiliateFeeRequestSchema.safeParse({ returnUrl: "https://evil.com/affiliate", environment: "live" }).success, false);
    assert.equal(affiliateFeeRequestSchema.safeParse({ returnUrl: "https://maqamy.co/affiliate", environment: "live", amount: 1 }).success, false);
  });
  it("calls the hosted payment service", () => {
    assert.equal(affiliateFeeEndpoint("https://maqamy.co"), "https://maqamy-sacred-spaces.lovable.app/api/public/payments/affiliate-fee");
  });
});
