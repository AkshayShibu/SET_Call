const STORAGE_KEY = "setcall-sheet-v1";

export function saveSheet(sheet) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(sheet));
}

export function loadSheet() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
