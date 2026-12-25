export function moveQueueItem(queue, movingId, targetId, after = false) {
  if (queue.length < 2 || String(queue[0]._id) === String(movingId)) return null;
  const pending = queue.slice(1);
  const movingIndex = pending.findIndex(item => String(item._id) === String(movingId));
  if (movingIndex < 0 || String(movingId) === String(targetId)) return null;
  const [moving] = pending.splice(movingIndex, 1);
  let targetIndex;
  if (String(queue[0]._id) === String(targetId)) targetIndex = 0;
  else {
    targetIndex = pending.findIndex(item => String(item._id) === String(targetId));
    if (targetIndex < 0) return null;
    if (after) targetIndex++;
  }
  pending.splice(targetIndex, 0, moving);
  if (queue.slice(1).every((item,index) => String(item._id) === String(pending[index]._id))) return null;
  return [queue[0], ...pending];
}
