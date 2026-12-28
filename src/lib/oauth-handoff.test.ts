import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildCallbackHash, hasOwnOAuthBroker, isTrustedReturn, parseCallbackHash, safeNext, validState } from "./oauth-handoff";

const state = "0123456789abcdef0123456789abcdef";
describe("Google sign-in hand-over", () => {
  it("only maqamy.co can receive a session", () => {
    assert.equal(isTrustedReturn("https://maqamy.co"), true);
    assert.equal(isTrustedReturn("https://www.maqamy.co"), true);
    assert.equal(isTrustedReturn("https://maqamy.co.evil.com"), false);
    assert.equal(isTrustedReturn("http://maqamy.co"), false);
  });
  it("knows which hosts sign in directly", () => {
    assert.equal(hasOwnOAuthBroker("maqamy-sacred-spaces.lovable.app"), true);
    assert.equal(hasOwnOAuthBroker("maqamy.co"), false);
  });
  it("round-trips the session and rejects a bad state", () => {
    const hash = buildCallbackHash({ access: "a.b.c", refresh: "r1", state });
    assert.deepEqual(parseCallbackHash("#" + hash), { access: "a.b.c", refresh: "r1", state });
    assert.equal(parseCallbackHash("#maqamy_at=a&maqamy_rt=r&maqamy_state=nope"), null);
    assert.equal(parseCallbackHash("#access_token=a&refresh_token=r"), null);
    assert.equal(validState(state), true);
  });
  it("keeps the next page on this site", () => {
    assert.equal(safeNext("/cart"), "/cart");
    assert.equal(safeNext("//evil.com"), "/");
    assert.equal(safeNext("https://evil.com"), "/");
  });
});
