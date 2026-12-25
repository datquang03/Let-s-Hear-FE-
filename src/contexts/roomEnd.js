export function markEnded(scope, room) {
  if (!scope.pendingEnd && room.playing && room.queue[0]) {
    scope.pendingEnd = {
      epoch: scope.epoch, id: room._id, item: room.queue[0]._id,
      anchor: room.anchor, retry: true
    };
  }
}

// Queue edits preserve the playback anchor. Seeking or restarting replaces it.
export function flushEnded(scope, send) {
  const end = scope.pendingEnd;
  if (!end || scope.lock) return;
  scope.pendingEnd = null;
  const room = scope.current;
  if (!room || scope.controller.signal.aborted || scope.epoch !== end.epoch ||
      room._id !== end.id || room.host !== room.account || !room.playing ||
      room.queue[0]?._id !== end.item || room.anchor !== end.anchor) return;
  return send(room._id, "/commands", { action: "NEXT", version: room.version }, end);
}
