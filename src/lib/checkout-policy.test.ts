import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { allowedCheckoutOrigin, checkoutEndpoint, checkoutRequestSchema } from "./checkout-policy";

describe("checkout hosting and ownership input", () => {
  it("sends maqamy.co checkout to the hosted payment service", () => {
    assert.equal(checkoutEndpoint("https://maqamy.co"), "https://maqamy-sacred-spaces.lovable.app/api/public/payments/checkout");
  });
  it("keeps local checkout local for verification", () => {
    assert.equal(checkoutEndpoint("http://localhost:8080"), "http://localhost:8080/api/public/payments/checkout");
  });
  it("sends editor-preview checkout to the public hosted payment service", () => {
    assert.equal(checkoutEndpoint("https://id-preview--8a8a7671-b7f9-43e9-801f-5ba5c4fed80e.lovable.app"), "https://maqamy-sacred-spaces.lovable.app/api/public/payments/checkout");
  });
  it("sends other hosted previews to the public hosted payment service", () => {
    assert.equal(checkoutEndpoint("https://preview.lovableproject.com"), "https://maqamy-sacred-spaces.lovable.app/api/public/payments/checkout");
  });
  it("rejects browser-supplied customer ownership and prices", () => {
    assert.equal(checkoutRequestSchema.safeParse({ orderNumber: "MQ-ABC12345", returnUrl: "https://maqamy.co/cart", environment: "live", userId: "other", total: 1 }).success, false);
  });
  it("accepts daily sequence order numbers and older MQ order numbers", () => {
    const valid = (orderNumber: string) => checkoutRequestSchema.safeParse({ orderNumber, returnUrl: `https://maqamy.co/cart?order=${orderNumber}`, environment: "live" }).success;
    for (const number of ["20261223001", "20261223999", "202612231000", "MQ-1A32EB6C"]) assert.equal(valid(number), true, number);
    for (const number of ["", "20261223", "2026122301", "20261223001 ", "20261223001;x", "19991223001", "MQ-", "MQ-abc12345"]) assert.equal(valid(number), false, number);
  });
  it("does not allow untrusted origins", () => {
    assert.equal(allowedCheckoutOrigin("https://evil.example"), false);
    assert.equal(allowedCheckoutOrigin("https://maqamy.co"), true);
  });
});