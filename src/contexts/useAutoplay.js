import { useEffect, useEffectEvent, useRef } from "react";
import { playbackApi } from "../services/playbackApi";
import { continueAutoplay, recommendations, smartSlots, weave } from "./playback";
import { requestFor, token } from "./playbackContract";

export default function useAutoplay(state, commit) {
  const session = state.playbackSessionId;
  const nearEnd = state.forward.length + state.contextQueue.length + state.playNextQueue.length + state.playLastQueue.length <= 3;
  const smart = state.smart && !state.smartDone && state.contextQueue.filter(t => t.smartPick).length < 2 &&
    smartSlots(state).length > 0;
  const mode = state.radio ? "RADIO" : smart ? "SMART_SHUFFLE" : "AUTOPLAY";
  const need = Boolean(session && (smart || ((state.radio || state.autoplayEnabled) &&
    (nearEnd || state.loading) && !state.exhausted && state.autoplayQueue.length <= 3)));
  const page = state.autoPage ?? 0;
  const rotation = useRef(null);
  const cursors = useRef(new Map());
  const latest = useEffectEvent(() => state);
  const update = useEffectEvent((key, fn) => commit(s => s.playbackSessionId === key ? fn(s) : s));

  const refill = Boolean(session && state.exhausted && (state.radio || state.autoplayEnabled) &&
    nearEnd && state.autoplayQueue.length <= 2 && !smart);
  const currentId = state.current?.queueItemId;
  const queued = state.autoplayQueue.length;
  useEffect(() => {
    if (!refill) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function replenish() {
      let cache = rotation.current;
      if (cache?.session !== session || Date.now() >= cache.until) {
        update(session, s => ({ ...s, autoError: false }));
        let tracks = [];
        try {
          const response = await playbackApi.rotation(signal);
          if (Array.isArray(response.data)) tracks = response.data;
        } catch {
          if (cache?.session === session) tracks = cache.tracks;
        }
        if (signal.aborted) return;
        cache = { session, tracks, until: Date.now() + 60000 };
        rotation.current = cache;
      }
      if (signal.aborted) return;
      update(session, s => {
        if (!s.exhausted || s.current?.queueItemId !== currentId) return s;
        const next = continueAutoplay(s, cache.tracks);
        return { ...next, autoError: !next.autoplayQueue.length && !next.contextQueue.length, loading: false };
      });
    }
    void replenish();
    return () => controller.abort();
  }, [session, refill, currentId, queued, state.hiddenIds]);

  useEffect(() => {
    const key = [session, Boolean(state.smart), state.radio ?? ""].join("/");
    const cache = cursors.current;
    if (cache.get("key") !== key) {
      cache.clear();
      cache.set("key", key);
    }
    if (!need) return;
    const controller = new AbortController();
    const { signal } = controller;
    const restored = latest();
    const fresh = () => ({ key, id: token(), next: null });
    let current = cache.get(mode);
    if (!current) {
      current = mode === "AUTOPLAY" && restored.nextCursor && restored.recommendationSessionId
        ? { key, id: restored.recommendationSessionId, next: restored.nextCursor } : fresh();
      cache.set(mode, current);
    }

    function batch(pointer) {
      const s = latest();
      const body = requestFor(s, pointer.id, pointer.next);
      if (mode === "RADIO") return playbackApi.radio(s.radio, body, signal);
      if (mode === "SMART_SHUFFLE") {
        body.limit = Math.min(3, smartSlots(s).length);
        return playbackApi.smart(body, signal);
      }
      return playbackApi.recommend(body, signal);
    }
    async function load() {
      update(session, s => ({ ...s, loading: true, autoError: false }));
      let result;
      try {
        result = await batch(current);
      } catch (error) {
        if (signal.aborted || error.response?.status !== 409) throw error;
        current = fresh();
        cache.set(mode, current);
        result = await batch(current);
      }
      if (signal.aborted) return;
      const { data, pagination } = result;
      current.next = pagination.nextCursor;
      const done = !pagination.hasMore || !pagination.nextCursor;
      const pointer = !done && mode === "AUTOPLAY" ? current : null;
      update(session, s => {
        const tracks = data.filter(t => !s.hiddenIds?.includes(t._id));
        const common = { loading: false, autoPage: page + 1, nextCursor: pointer?.next ?? null,
          recommendationSessionId: pointer?.id ?? null };
        if (mode === "SMART_SHUFFLE") {
          const next = weave(s, tracks);
          return { ...next, ...common, smartDone: done || next.contextQueue.length === s.contextQueue.length };
        }
        const next = recommendations(s, tracks);
        const empty = next.autoplayQueue.length === s.autoplayQueue.length ? (s.emptyPages ?? 0) + 1 : 0;
        return { ...next, ...common, emptyPages: empty, autoComplete: done, exhausted: done || empty >= 3 };
      });
    }
    void load().catch(() => {
      if (signal.aborted) return;
      update(session, s => mode === "SMART_SHUFFLE" ? { ...s, loading: false, smartDone: true, smartError: true }
        : { ...s, loading: false, exhausted: true, autoError: false });
    });
    return () => controller.abort();
  }, [session, mode, state.smart, state.radio, need, page]);
}
