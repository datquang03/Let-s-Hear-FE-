const date = new Intl.DateTimeFormat("vi-VN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const hour = new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit" });

export function mergeHistory(previous, incoming) {
  const byEntry = new Map();
  for (const entry of [...previous, ...incoming]) {
    if (!entry._id || !Number.isFinite(Date.parse(entry.listenedAt))) continue;
    byEntry.set(entry._id, entry);
  }
  return [...byEntry.values()].sort((a,b) => Date.parse(b.listenedAt) - Date.parse(a.listenedAt) || b._id.localeCompare(a._id));
}

export function groupHistory(entries, today = new Date()) {
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const groups = new Map();
  for (const entry of entries) {
    const stamp = new Date(entry.listenedAt);
    const key = stamp.toDateString();
    const label = key === today.toDateString() ? "Hôm nay" : key === yesterday.toDateString() ? "Hôm qua" : date.format(stamp);
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push({ entry, time: hour.format(stamp) });
  }
  return [...groups];
}

export function createHistoryCache(accountId) {
  let entries = null;
  let page = 0;
  let pages = 0;
  return {
    accountId,
    read: () => entries,
    next: () => page < pages ? page+1 : null,
    store(data, pagination) {
      const ids = new Set(data.map(e => e._id));
      const retain = pagination.page > 1 || entries?.some(e => ids.has(e._id));
      entries = mergeHistory(retain ? entries : [], data).slice(0,pagination.total);
      page = retain ? Math.max(page, pagination.page) : pagination.page;
      pages = pagination.pages;
      return entries;
    }
  };
}
