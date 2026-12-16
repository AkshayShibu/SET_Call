import test from "node:test";
import assert from "node:assert/strict";
import { sortByTime, encodeSheet, decodeSheet, validSheet } from "../src/utils.js";

test("sortByTime orders entries from earliest to latest", () => {
  const items = [{ time: "12:00" }, { time: "07:30" }, { time: "09:00" }];
  assert.deepEqual(sortByTime(items, "time").map(x => x.time), ["07:30", "09:00", "12:00"]);
});

test("share encoding round-trips Unicode sheet data", () => {
  const sheet = { production: "Café scene", shoot: { date: "2026-12-20" }, scenes: [], cast: [] };
  assert.deepEqual(decodeSheet(encodeSheet(sheet)), sheet);
});

test("validSheet rejects incomplete data", () => {
  assert.equal(validSheet({ shoot: {}, scenes: [], cast: [] }), true);
  assert.equal(validSheet({ scenes: [], cast: [] }), false);
});
