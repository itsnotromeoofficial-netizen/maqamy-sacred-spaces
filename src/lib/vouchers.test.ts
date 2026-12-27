import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { voucherStatus } from "./vouchers";

const base = { offer_type: "percent", offer_value: 10, applies_to: "all", active: true, starts_on: null, ends_on: null, max_uses: null };
const now = Date.UTC(2026, 3, 10, 4); // 10 Apr 2026, noon in Malaysia

describe("voucher status", () => {
  it("is live inside its dates", () => assert.equal(voucherStatus({ ...base, starts_on: "2026-04-01", ends_on: "2026-04-30" }, 0, now), "Live"));
  it("is scheduled before it starts", () => assert.equal(voucherStatus({ ...base, starts_on: "2026-04-11" }, 0, now), "Scheduled"));
  it("ends after its last day", () => assert.equal(voucherStatus({ ...base, ends_on: "2026-04-09" }, 0, now), "Ended"));
  it("runs through its last day", () => assert.equal(voucherStatus({ ...base, ends_on: "2026-04-10" }, 0, now), "Live"));
  it("is used up at its limit", () => assert.equal(voucherStatus({ ...base, max_uses: 3 }, 3, now), "Used up"));
  it("is off when switched off", () => assert.equal(voucherStatus({ ...base, active: false }, 0, now), "Off"));
});
