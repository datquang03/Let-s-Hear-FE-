export const lanes = ["forward", "playNextQueue", "contextQueue", "playLastQueue", "autoplayQueue"];
export const playable = t => Boolean(t?._id && !t.isDeleted && typeof t.audioFile === "string" &&
  t.audioFile.trim() && !/^(?!https?:)[a-z]+:/i.test(t.audioFile.trim()));

function id() {
  return crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join("-");
}

export function initial() {
  return {
    current: null, playbackContext: null, playbackSessionId: null, originalContextTracks: [],
    repeatOrder: [], forward: [], contextQueue: [], playNextQueue: [], playLastQueue: [], autoplayQueue: [],
    playbackHistory: [], seen: [], repeatMode: "OFF", shuffle: false, autoplayEnabled: true,
    exhausted: false, loading: false
  };
}

function items(tracks, source, lane) {
  return tracks.filter(t => playable(t) || t?.deferred).map((track, order) => ({
    track, order, songId: track._id, queueItemId: lane + "_" + id(), source, lane
  }));
}

function shuffle(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function upcoming(s) {
  return lanes.flatMap(k => k === "autoplayQueue" && !s.autoplayEnabled && !s.radio ? [] : s[k]);
}

export function context(s, tracks, songId, source, keep = true, random = s.shuffle) {
  const originalContextTracks = tracks.filter(playable);
  if (!originalContextTracks.length) return s;
  const start = Math.max(0, originalContextTracks.findIndex(t => t._id === songId));
  const list = items(originalContextTracks, source, "contextQueue");
  const ordered = random && !songId ? shuffle(list) : list.slice(start);
  const [current, ...rest] = ordered;
  return {
    ...initial(), hiddenIds: s.hiddenIds ?? [], originalContextTracks, playbackContext: source, playbackSessionId: id(),
    repeatOrder: random ? shuffle(originalContextTracks) : originalContextTracks,
    shuffle: random, repeatMode: s.repeatMode, autoplayEnabled: s.autoplayEnabled,
    current, contextQueue: random && songId ? shuffle(rest) : rest,
    playNextQueue: keep ? s.playNextQueue : [], playLastQueue: keep ? s.playLastQueue : [],
    playbackHistory: s.current ? [...s.playbackHistory, s.current].slice(-150) : [],
    seen: [...s.playbackHistory.slice(-10), s.current, current].filter(Boolean).map(x => x.songId)
  };
}

export function shuffled(s) {
  return { ...s, shuffle: !s.shuffle,
    repeatOrder: s.shuffle ? s.originalContextTracks : shuffle(s.originalContextTracks),
    contextQueue: s.shuffle
    ? [...s.contextQueue].sort((a,b) => a.order - b.order) : shuffle(s.contextQueue) };
}

export function insert(s, tracks, lane, source) {
  const batch = items(tracks, source, lane);
  const ids = new Set(batch.map(x => x.songId));
  const target = lane === "playNextQueue" && s.forward.length ? "forward" : lane;
  return { ...s, [target]: lane === "playNextQueue" ? [...batch, ...s[target]] : [...s[target], ...batch],
    autoplayQueue: s.autoplayQueue.filter(x => !ids.has(x.songId)) };
}

export function recommendations(s, tracks) {
  const excluded = new Set([...s.seen, ...s.originalContextTracks.map(t => t._id),
    ...upcoming(s).map(x => x.songId), s.current?.songId]);
  const accepted = [];
  for (const track of tracks) {
    if (!playable(track) || excluded.has(track._id)) continue;
    excluded.add(track._id);
    accepted.push(track);
    if (accepted.length === 10) break;
  }
  const batch = items(accepted, { type: "RECOMMENDATION", name: "AutoPlay" }, "autoplayQueue");
  return { ...s, autoplayQueue: [...s.autoplayQueue, ...batch], loading: false, exhausted: !batch.length };
}

// A finished recommendation cursor is final. Continue from a separate pool,
// keeping explicit queues, hidden tracks and the current song out of rotation.
export function continueAutoplay(s, pool = []) {
  if (!s.current || (!s.autoplayEnabled && !s.radio)) return s;
  const blocked = new Set([...(s.hiddenIds ?? []), ...upcoming(s).map(item => item.songId)]);
  const current = s.current.track;
  const last = new Map(s.playbackHistory.map((item, i) => [item.songId, i]));
  const candidates = new Map();
  for (const track of [...pool, ...s.playbackHistory.map(item => item.track), ...s.originalContextTracks]) {
    if (!playable(track) || track._id === current._id || blocked.has(track._id)) continue;
    if (!candidates.has(track._id)) candidates.set(track._id, track);
  }
  const picks = [...candidates.values()]
    .sort((a, b) => (last.get(a._id) ?? -1) - (last.get(b._id) ?? -1))
    .slice(0, 10);
  if (!picks.length && !upcoming(s).length && playable(current) && !blocked.has(current._id)) picks.push(current);
  if (!picks.length) return s;
  const extra = items(picks, { type: "RECOMMENDATION", name: "AutoPlay" }, "autoplayQueue");
  return { ...s, autoplayQueue: [...s.autoplayQueue, ...extra] };
}

export function move(s, lane, from, to) {
  if (!lanes.includes(lane) || !s[lane][from]) return s;
  const list = [...s[lane]];
  const [entry] = list.splice(from, 1);
  if (to != null) list.splice(to, 0, entry);
  return { ...s, [lane]: list };
}

export function peek(s) {
  const queued = s.forward[0] ?? s.playNextQueue[0] ?? s.contextQueue[0] ?? s.playLastQueue[0];
  if (queued) return queued.track;
  if (s.repeatMode === "ALL") return s.repeatOrder[0];
  if (s.autoplayEnabled || s.radio) return s.autoplayQueue[0]?.track;
}

export function advance(s, natural = false, jump) {
  if (natural && s.repeatMode === "ONE") return s;
  const next = { ...s };
  for (const lane of lanes) {
    if (lane === "autoplayQueue") {
      if (!jump && s.repeatMode === "ALL" && s.originalContextTracks.length) {
        const cycle = items(s.originalContextTracks, s.playbackContext, "contextQueue");
        if (s.shuffle) {
          const order = new Map(s.repeatOrder.map((t,i) => [t._id, i]));
          cycle.sort((a,b) => order.get(a.songId) - order.get(b.songId));
        }
        next.contextQueue = cycle;
        next.current = next.contextQueue.shift();
        if (s.shuffle) next.repeatOrder = shuffle(s.originalContextTracks);
        break;
      }
      if (!s.autoplayEnabled && !s.radio) break;
    }
    const list = s[lane];
    const index = jump ? list.findIndex(x => x.queueItemId === jump) : 0;
    if (list[index]) {
      next.current = list[index];
      next[lane] = list.slice(index + 1);
      break;
    }
    next[lane] = [];
  }
  if (next.current === s.current) return null;
  next.playbackHistory = [...s.playbackHistory, s.current].slice(-150);
  next.seen = [...new Set([...s.seen, next.current.songId])];
  return next;
}

export function back(s) {
  if (!s.playbackHistory.length) return null;
  return { ...s, current: s.playbackHistory.at(-1), playbackHistory: s.playbackHistory.slice(0,-1),
    forward: [s.current, ...s.forward] };
}

// Store one metadata record per song even when users enqueue many copies.
// Lyrics are loaded separately by Listening Studio.
export function pack(state) {
  const catalog = new Map();
  function remember(track) {
    if (!catalog.has(track._id)) {
      const copy = { ...track };
      delete copy.lyrics;
      catalog.set(track._id, copy);
    }
    return track._id;
  }
  const compact = item => ({ ...item, track: remember(item.track) });
  const result = { ...state, current: compact(state.current),
    originalContextTracks: state.originalContextTracks.map(remember),
    repeatOrder: state.repeatOrder.map(remember) };
  for (const lane of [...lanes, "playbackHistory"]) result[lane] = state[lane].map(compact);
  delete result.nextCursor;
  delete result.recommendationSessionId;
  return { ...result, catalog: [...catalog.values()] };
}

export function unpack(saved) {
  const { catalog, ...state } = saved;
  const tracks = new Map(catalog.filter(t => t.deferred || playable(t)).map(t => [t._id,t]));
  const expand = item => ({ ...item, track: tracks.get(item.songId) });
  state.current = expand(saved.current);
  state.originalContextTracks = saved.originalContextTracks.map(id => tracks.get(id)).filter(Boolean);
  state.repeatOrder = saved.repeatOrder.map(id => tracks.get(id)).filter(Boolean);
  for (const lane of [...lanes, "playbackHistory"]) {
    state[lane] = saved[lane].map(expand).filter(item => item.track);
  }
  return state;
}

export function smartSlots(s) {
  let count = s.current?.lane === "contextQueue" && !s.current.smartPick ? 1 : 0;
  const slots = [];
  s.contextQueue.forEach((item,i) => {
    if (item.smartPick) count = 0;
    else if (++count === 3) {
      if (s.contextQueue[i+1] && !s.contextQueue[i+1].smartPick) slots.push(i+1);
      count = 0;
    }
  });
  return slots;
}

export function weave(s, tracks) {
  const slots = smartSlots(s);
  const picks = recommendations(s, tracks).autoplayQueue.slice(s.autoplayQueue.length);
  const contextQueue = [...s.contextQueue];
  picks.slice(0,slots.length).forEach((item,i) => {
    contextQueue.splice(slots[i]+i, 0, { ...item, smartPick: true, lane: "contextQueue", queueItemId: "smart_" + id() });
  });
  return { ...s, contextQueue };
}

export function switchSmart(s) {
  return { ...s, smart: !s.smart, smartDone: false, smartError: false,
    contextQueue: s.smart ? s.contextQueue.filter(x => !x.smartPick) : s.contextQueue,
    forward: s.smart ? s.forward.filter(x => !x.smartPick) : s.forward,
    nextCursor: null, recommendationSessionId: null, loading: false };
}
