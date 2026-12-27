import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { commissionFor, csvCell, discountFor, itemSummary, malaysiaDate, monthRange, monthStart, normaliseCode, readRef, recentMonths, validCode } from "./affiliate";

describe("affiliate codes", () => {
  it("normalises to capitals and digits", () => {
    assert.equal(normaliseCode(" aina-10 "), "AINA10");
    assert.equal(validCode("AINA10"), true);
    assert.equal(validCode("AB"), false);
    assert.equal(validCode("A".repeat(17)), false);
  });
});

describe("money", () => {
  it("rounds the customer discount down", () => {
    assert.equal(discountFor(2800, 10), 280);
    assert.equal(discountFor(2805, 10), 280);
    assert.equal(discountFor(2800, 0), 0);
  });
  it("pays commission on what the customer paid", () => {
    assert.deepEqual(commissionFor(2800, 280, 10), { base: 2520, amount: 252 });
    assert.deepEqual(commissionFor(3200, 320, 8), { base: 2880, amount: 230 });
    assert.deepEqual(commissionFor(100, 500, 10), { base: 0, amount: 0 });
  });
});

describe("referral memory", () => {
  const now = Date.UTC(2026, 11, 27);
  it("keeps a referral for 30 days", () => {
    assert.deepEqual(readRef(JSON.stringify({ code: "aina", at: now - 29 * 86_400_000 }), now), { code: "AINA", at: now - 29 * 86_400_000 });
    assert.equal(readRef(JSON.stringify({ code: "AINA", at: now - 31 * 86_400_000 }), now), null);
  });
  it("ignores junk", () => {
    assert.equal(readRef("not json", now), null);
    assert.equal(readRef(JSON.stringify({ code: 5, at: now }), now), null);
    assert.equal(readRef(null, now), null);
  });
});

describe("months in Malaysia time", () => {
  it("uses UTC+8 for the day and month", () => {
    assert.equal(malaysiaDate(Date.UTC(2026, 11, 31, 17)), "2027-01-01");
    assert.equal(monthStart(Date.UTC(2026, 11, 31, 15)), "2026-12-01");
  });
  it("lists recent months newest first", () => {
    assert.deepEqual(recentMonths(Date.UTC(2026, 1, 10), 3), ["2026-02-01", "2026-01-01", "2025-12-01"]);
  });
  it("gives month boundaries at Malaysian midnight", () => {
    assert.deepEqual(monthRange("2026-12-01"), { start: "2026-11-30T16:00:00.000Z", end: "2026-12-31T16:00:00.000Z" });
  });
});

describe("reports", () => {
  it("summarises items", () => {
    assert.equal(itemSummary([{ quantity: 1, collection: "Niizam", package: "Essential" }]), "1 × Niizam Essential");
    assert.equal(itemSummary(null), "");
  });
  it("makes CSV cells safe", () => {
    assert.equal(csvCell("=SUM(A1)"), "'=SUM(A1)");
    assert.equal(csvCell('a,"b"'), '"a,""b"""');
    assert.equal(csvCell(252), "252");
  });
});

import { codeUnlockDate } from "./affiliate";
describe("link name lock", () => {
  it("unlocks 3 calendar months after the name was set", () => assert.equal(codeUnlockDate("2026-12-20T04:00:00Z").toISOString(), "2027-03-20T04:00:00.000Z"));
  it("handles month ends", () => assert.equal(codeUnlockDate("2026-11-30T00:00:00Z").toISOString().slice(0, 10), "2027-02-28"));
});
