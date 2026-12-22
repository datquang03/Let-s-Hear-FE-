export function roomPosition(room, duration, now = Date.now()) {
  const elapsed = Math.max(0, (now + room.offset - Date.parse(room.anchor)) / 1000);
  return Math.min(duration || Infinity, room.position + (room.playing ? elapsed : 0));
}

export function parseInvite(code) {
  const match = /^([a-f0-9]{24})\s+([\w-]{32})$/i.exec(code.trim());
  return match ? match.slice(1) : null;
}

export function nextItem(queue) {
  return queue.slice(1).reduce((best,item) => !best || item.votes.length > best.votes.length ? item : best, null);
}
