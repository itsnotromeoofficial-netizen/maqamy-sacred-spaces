import { describe, it as test } from "node:test";
import { strict as assert } from "node:assert";

import { SKY, mixHex, moonPhase, skyAt } from "./watch-sky";

const times = { fajr: "06:00", syuruk: "07:10", asr: "16:20", maghrib: "19:20", isha: "20:30" };
const min = (h: number, m = 0) => h * 60 + m;

describe("watch sky", () => {
  test("night before Subuh and after Isyak", () => {
    assert.deepEqual(skyAt(min(3), times), SKY.night);
    assert.deepEqual(skyAt(min(22), times), SKY.night);
  });
  test("full day between an hour after Syuruk and Asar", () => {
    assert.deepEqual(skyAt(min(12), times), SKY.day);
  });
  test("stars fade through dawn and are gone by Syuruk", () => {
    const dawn = skyAt(min(6, 20), times);
    assert.ok(dawn.stars > 0 && dawn.stars < 1);
    assert.equal(skyAt(min(7, 10), times).stars, 0);
  });
  test("sunset at Maghrib", () => {
    assert.deepEqual(skyAt(min(19, 20), times), SKY.sunset);
  });
  test("colours blend", () => {
    assert.equal(mixHex("#000000", "#ffffff", 0.5), "#808080");
  });
  test("moon is near full mid-month and thin at the start", () => {
    assert.ok(moonPhase(15).lit > 0.95);
    assert.ok(moonPhase(2).lit < 0.1);
    assert.equal(moonPhase(5).waxing, true);
    assert.equal(moonPhase(25).waxing, false);
  });
});
