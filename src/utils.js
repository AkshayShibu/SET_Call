const TIME_RE = /^(\d{1,2}):(\d{2})$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function timeToMinutes(value) {
  const match = TIME_RE.exec(String(value || ""));
  if (!match) return Infinity;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return Infinity;
  return hours * 60 + minutes;
}

// Sort by real clock time (so "9:00" < "10:00"), then by number/name.
export function sortByTime(items, field) {
  const tie = (item) => String(item.number ?? item.name ?? "");
  return [...items].sort((a, b) => {
    const diff = timeToMinutes(a[field]) - timeToMinutes(b[field]);
    if (diff !== 0 && !Number.isNaN(diff)) return diff;
    return tie(a).localeCompare(tie(b), undefined, { numeric: true });
  });
}

export function encodeSheet(sheet) {
  const json = JSON.stringify(sheet);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  bytes.forEach((byte) => binary += String.fromCharCode(byte));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function decodeSheet(encoded) {
  const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - base64.length % 4) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

export function localDateValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function makeId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function blankSheet() {
  return {
    id: makeId(),
    production: "",
    shoot: { date: localDateValue(), location: "", generalCall: "" },
    scenes: [],
    cast: []
  };
}

const text = (value) => (typeof value === "string" ? value : "");
const cleanTime = (value) => (timeToMinutes(value) === Infinity ? "" : String(value));
const cleanDate = (value) => (DATE_RE.test(String(value)) ? String(value) : "");

// Returns a clean, safe copy of a sheet, or null if the data is unusable.
// Used for localStorage, the old v1 save and shared links.
export function normalizeSheet(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (!raw.shoot || typeof raw.shoot !== "object" || Array.isArray(raw.shoot)) return null;
  if (!Array.isArray(raw.scenes) || !Array.isArray(raw.cast)) return null;

  return {
    id: text(raw.id) || makeId(),
    production: text(raw.production),
    shoot: {
      date: cleanDate(raw.shoot.date),
      location: text(raw.shoot.location),
      generalCall: cleanTime(raw.shoot.generalCall)
    },
    scenes: raw.scenes
      .filter((s) => s && typeof s === "object")
      .map((s) => ({
        id: text(s.id) || makeId(),
        number: text(s.number),
        description: text(s.description),
        time: cleanTime(s.time)
      })),
    cast: raw.cast
      .filter((c) => c && typeof c === "object")
      .map((c) => ({
        id: text(c.id) || makeId(),
        name: text(c.name),
        character: text(c.character),
        callTime: cleanTime(c.callTime)
      }))
  };
}

export function validSheet(sheet) {
  return normalizeSheet(sheet) !== null;
}

// Safe file name for "Save as PDF" (the browser uses document.title).
export function sheetTitle(sheet) {
  const name = (sheet.production || "Untitled production").trim();
  const date = sheet.shoot.date || "no-date";
  return `${name} - ${date} - Call Sheet`.replace(/[\\/:*?"<>|]+/g, "-");
}

export function hasDuplicateScene(scenes, number, ignoreId = "") {
  const wanted = String(number).trim().toLowerCase();
  return scenes.some((s) => s.id !== ignoreId && String(s.number).trim().toLowerCase() === wanted);
}
