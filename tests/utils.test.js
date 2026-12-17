import test from "node:test";
import assert from "node:assert/strict";
import {
  sortByTime, encodeSheet, decodeSheet, validSheet, normalizeSheet,
  timeToMinutes, sheetTitle, hasDuplicateScene, blankSheet
} from "../src/utils.js";

test("sortByTime orders entries from earliest to latest", () => {
  const items = [{ time: "12:00" }, { time: "07:30" }, { time: "09:00" }];
  assert.deepEqual(sortByTime(items, "time").map(x => x.time), ["07:30", "09:00", "12:00"]);
});

test("sortByTime compares real clock time, not text", () => {
  const items = [{ time: "10:00" }, { time: "9:00" }, { time: "08:00" }];
  assert.deepEqual(sortByTime(items, "time").map(x => x.time), ["08:00", "9:00", "10:00"]);
});

test("sortByTime breaks ties by scene number, numerically, and puts missing times last", () => {
  const items = [
    { time: "", number: "1" },
    { time: "09:00", number: "10" },
    { time: "09:00", number: "2" }
  ];
  assert.deepEqual(sortByTime(items, "time").map(x => x.number), ["2", "10", "1"]);
});

test("timeToMinutes rejects invalid values", () => {
  assert.equal(timeToMinutes("07:30"), 450);
  assert.equal(timeToMinutes("24:00"), Infinity);
  assert.equal(timeToMinutes(undefined), Infinity);
  assert.equal(timeToMinutes(42), Infinity);
});

test("share encoding round-trips Unicode sheet data", () => {
  const sheet = { production: "Café scene", shoot: { date: "2026-12-20" }, scenes: [], cast: [] };
  assert.deepEqual(decodeSheet(encodeSheet(sheet)), sheet);
});

test("validSheet rejects incomplete data", () => {
  assert.equal(validSheet({ shoot: {}, scenes: [], cast: [] }), true);
  assert.equal(validSheet({ scenes: [], cast: [] }), false);
  assert.equal(validSheet({ shoot: 1, scenes: [], cast: [] }), false);
  assert.equal(validSheet({ shoot: {}, scenes: {}, cast: [] }), false);
  assert.equal(validSheet(null), false);
});

test("normalizeSheet cleans bad fields instead of letting them crash rendering", () => {
  const sheet = normalizeSheet({
    shoot: { date: "not-a-date", location: 5, generalCall: "99:99" },
    scenes: [null, { number: 1, time: 900, description: "x" }],
    cast: [{ name: "A", character: "B", callTime: "07:00" }]
  });
  assert.equal(sheet.shoot.date, "");
  assert.equal(sheet.shoot.location, "");
  assert.equal(sheet.shoot.generalCall, "");
  assert.equal(sheet.scenes.length, 1);
  assert.equal(sheet.scenes[0].time, "");
  assert.equal(sheet.cast[0].callTime, "07:00");
  assert.ok(sheet.cast[0].id);
});

test("each new sheet gets its own id, so two projects stay separate", () => {
  assert.notEqual(blankSheet().id, blankSheet().id);
});

test("sheetTitle gives each project its own PDF file name", () => {
  const a = { production: "Film A", shoot: { date: "2026-12-20" } };
  const b = { production: "Film B", shoot: { date: "2026-12-21" } };
  assert.notEqual(sheetTitle(a), sheetTitle(b));
  assert.equal(sheetTitle({ production: "A/B", shoot: { date: "" } }), "A-B - no-date - Call Sheet");
});

test("hasDuplicateScene ignores case, spaces and the scene being edited", () => {
  const scenes = [{ id: "1", number: "01" }, { id: "2", number: "2A" }];
  assert.equal(hasDuplicateScene(scenes, " 2a "), true);
  assert.equal(hasDuplicateScene(scenes, "2a", "2"), false);
  assert.equal(hasDuplicateScene(scenes, "03"), false);
});
