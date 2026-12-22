export function roomPosition(room, duration, now = Date.now()) {
  const elapsed = Math.max(0, (now + room.offset - Date.parse(room.anchor)) / 1000);
  return Math.min(duration || Infinity, room.position + (room.playing ? elapsed : 0));
}
