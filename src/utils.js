export function sortByTime(items, field) {
  return [...items].sort((a, b) => String(a[field] || "").localeCompare(String(b[field] || "")));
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

export function validSheet(sheet) {
  return Boolean(
    sheet &&
    typeof sheet === "object" &&
    sheet.shoot &&
    Array.isArray(sheet.scenes) &&
    Array.isArray(sheet.cast)
  );
}
