import { initial, upcoming, lanes } from "./playback.js";

export const token = () => crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join("-");
const valid = id => typeof id === "string" && /^[a-f0-9]{24}$/i.test(id);
function ids(values, max) {
  return [...new Set(values.filter(valid))].slice(0, max);
}

export function sourceOf({ type, id }) {
  if (["ARTIST","ALBUM","PLAYLIST","SAVED_PLAYLIST"].includes(type) && !valid(id)) return { type: "RECOMMENDATION" };
  return valid(id) && type !== "FAVORITES" ? { type, id } : { type };
}

export function requestFor(s, sessionId, cursor) {
  return { requestId: token(), playbackSessionId: s.playbackSessionId, sessionId, cursor, context: sourceOf(s.playbackContext), currentSongId: s.current.songId,
    seedSongIds: ids(s.originalContextTracks.map(t => t._id), 50),
    excludeSongIds: ids(upcoming(s).map(x => x.songId), 500),
    recentlyPlayedIds: ids(s.playbackHistory.map(x => x.songId).reverse(), 100), limit: 10 };
}

export function snapshotOf(s, deviceId, position, volume) {
  const laneByItem = new Map();
  for (const key of lanes) {
    for (const item of s[key]) laneByItem.set(item, key);
  }
  const result = { deviceId, context: sourceOf(s.playbackContext), currentQueueItemId: s.current.queueItemId,
    queue: [s.current, ...upcoming(s)].slice(0,500).map(item => ({
      queueItemId: item.queueItemId, songId: item.songId,
      lane: laneByItem.get(item) ?? item.lane,
      sourceType: item.source?.type, originalIndex: item.order
    })),
    historyIds: s.playbackHistory.slice(-100).map(x => x.songId),
    originalOrderIds: s.originalContextTracks.slice(0,500).map(t => t._id),
    shuffle: s.shuffle, autoPlay: s.autoplayEnabled, repeat: s.repeatMode, volume,
    position: Math.min(86400, Math.max(0, position || 0)) };
  if (!s.radio && !s.smart && s.nextCursor && s.recommendationSessionId) {
    result.recommendationSessionId = s.recommendationSessionId;
    result.nextCursor = s.nextCursor;
  }
  // Prefer the full queue over optional fields when approaching Express's body limit.
  const size = () => JSON.stringify(result).length;
  if (size() > 101900) result.queue.forEach(q => { delete q.sourceType; });
  if (size() > 101900) result.queue.forEach(q => { delete q.originalIndex; });
  if (size() > 101900) delete result.originalOrderIds;
  if (size() > 101900) delete result.historyIds;
  if (size() > 101900) {
    const excess = size() - 101900;
    result.queue.splice(Math.max(1, result.queue.length - Math.ceil(excess / 80)));
  }
  return result;
}

// Remote snapshots contain IDs only. Resolve metadata when an item reaches the head.
export function fromSnapshot(snapshot, owner) {
  const { queue, context, currentQueueItemId } = snapshot;
  const index = queue.findIndex(q => q.queueItemId === currentQueueItemId);
  if (index < 0) return null;
  const source = { ...context, name: "Phiên nghe đã lưu" };
  const s = { ...initial(), owner, playbackContext: source, playbackSessionId: token(),
    shuffle: snapshot.shuffle, repeatMode: snapshot.repeat, autoplayEnabled: snapshot.autoPlay };
  const entries = queue.map((q,order) => {
    const lane = q.lane ?? lanes.find(k => q.queueItemId.startsWith(k + "_")) ?? "contextQueue";
    return { ...q, smartPick: q.queueItemId.startsWith("smart_"), order: q.originalIndex ?? order, lane, source: q.sourceType ? { type: q.sourceType } : source, track: { _id: q.songId, deferred: true } };
  });
  s.current = entries[index];
  s.seen = entries.slice(0,index+1).map(q => q.songId);
  s.originalContextTracks = entries.filter(q => q.lane === "contextQueue").map(q => q.track);
  const deferred = _id => ({ _id, deferred: true });
  if (snapshot.originalOrderIds?.length) s.originalContextTracks = snapshot.originalOrderIds.map(deferred);
  s.playbackHistory = (snapshot.historyIds ?? []).map(songId => ({
    songId, queueItemId: token(), track: deferred(songId), source, lane: "contextQueue"
  }));
  s.seen.push(...(snapshot.historyIds ?? []));
  s.repeatOrder = s.originalContextTracks;
  const pending = entries.slice(index+1);
  // On another device, keep queued picks without starting a new Smart Shuffle session.
  const grouped = pending.every((item,i) => !i || lanes.indexOf(item.lane) >= lanes.indexOf(pending[i-1].lane));
  for (const item of pending) s[grouped ? item.lane : "contextQueue"].push(item);
  return s;
}

export const reasons = {
  SAME_MOOD: "Cùng cảm xúc", SAME_GENRE: "Cùng thể loại", SAME_TAG: "Cùng chủ đề",
  SAME_ARTIST: "Cùng nghệ sĩ", BASED_ON_TASTE: "Theo gu của bạn",
  TRENDING_MATCH: "Đang được nghe nhiều", DISCOVERY: "Khám phá mới"
};
export const reasonFor = track => reasons[track?.recommendation?.reason];
