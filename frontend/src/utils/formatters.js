export function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

export function fmtTime(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleString();
  } catch {
    return String(iso ?? "");
  }
}

export function bytesToKb(n) {
  return `${Math.round((n || 0) / 1024)} KB`;
}

export function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

