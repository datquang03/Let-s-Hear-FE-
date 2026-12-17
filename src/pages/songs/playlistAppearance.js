export const styles = ["Midnight Vinyl", "Golden Hour", "Aurora Wave", "Neon Pulse", "Lavender Dream", "Monochrome"];

export function localStyle(id) {
  try {
    const value = localStorage.getItem("lh:playlist:style:" + id);
    if (value !== null && styles[Number(value)]) return Number(value);
  } catch { /* Storage can be disabled. */ }
  return null;
}

export function saveStyle(id, index) {
  try { localStorage.setItem("lh:playlist:style:" + id, String(index)); }
  catch { /* The default cover remains available in private browsing. */ }
}

export function fallbackStyle(id) {
  return localStyle(id) ?? Array.from(String(id)).reduce((n,c) => (n + c.charCodeAt(0)) % styles.length,0);
}
