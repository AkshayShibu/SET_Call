import { blankSheet, normalizeSheet } from "./utils.js";

const STORE_KEY = "setcall-sheets-v2";
const OLD_KEY = "setcall-sheet-v1"; // single-sheet save from earlier versions

function freshStore() {
  const sheet = blankSheet();
  return { sheets: [sheet], activeId: sheet.id };
}

// Loads every saved call sheet. Migrates the old single sheet without deleting it.
export function loadStore() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const sheets = (Array.isArray(parsed?.sheets) ? parsed.sheets : [])
        .map(normalizeSheet)
        .filter(Boolean);
      if (sheets.length) {
        const activeId = sheets.some((s) => s.id === parsed.activeId) ? parsed.activeId : sheets[0].id;
        return { sheets, activeId };
      }
    }

    const old = localStorage.getItem(OLD_KEY);
    if (old) {
      const sheet = normalizeSheet(JSON.parse(old));
      if (sheet) return { sheets: [sheet], activeId: sheet.id };
    }
  } catch {
    // Corrupt storage: start fresh below.
  }
  return freshStore();
}

// Returns false if the browser refused the write (private mode, quota full).
export function saveStore(store) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}
