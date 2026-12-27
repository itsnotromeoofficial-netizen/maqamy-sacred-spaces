import { describe, it as test } from "node:test";
import { strict as assert } from "node:assert";

import { metalForHour } from "./maqamy-watch";

describe("watch metal by hour", () => {
  test("7 to 13 is white gold", () => {
    for (const h of [7, 10, 13]) assert.equal(metalForHour(h), "white");
  });
  test("14 to 22 is rose gold", () => {
    for (const h of [14, 18, 22]) assert.equal(metalForHour(h), "rose");
  });
  test("the rest is yellow gold", () => {
    for (const h of [23, 0, 3, 6]) assert.equal(metalForHour(h), "yellow");
  });
});
