import { useEffect, useState } from "react";
import { send } from "../services/playbackApi";

export function useSource(id, { quality = "ORIGINAL", normalization = "TRACK" }, account) {
  const [entry, set] = useState(null);
  const key = [account, id, quality, normalization].join("/");
  useEffect(() => {
    if (!id || !account) return;
    const controller = new AbortController();
    send("get", "/songs/" + id + "/playback-source", undefined, controller.signal, false,
      { quality, normalization }).then(({ data }) => {
      if (!controller.signal.aborted && data.songId === id) set({ key, data });
    }).catch(() => { if (!controller.signal.aborted) set({ key, data: null }); });
    return () => controller.abort();
  }, [key, account, id, quality, normalization]);
  return entry?.key === key ? entry.data : undefined;
}

export function useOverlap(fromSongId, toSongId, maxSeconds, account) {
  const [plan, set] = useState(null);
  const key = [account, fromSongId, toSongId, maxSeconds].join("/");
  useEffect(() => {
    if (!account || !fromSongId || !toSongId || fromSongId === toSongId || !maxSeconds) return;
    const controller = new AbortController();
    send("post", "/songs/me/transition", { fromSongId, toSongId, maxSeconds }, controller.signal, false)
      .then(({ data }) => {
        if (!controller.signal.aborted) set({ key, seconds: data.mode === "CROSSFADE" ? Math.min(maxSeconds, data.overlapSeconds) : 0 });
      }).catch(() => { if (!controller.signal.aborted) set({ key, seconds: 0 }); });
    return () => controller.abort();
  }, [key, account, fromSongId, toSongId, maxSeconds]);
  return plan?.key === key ? plan.seconds : 0;
}
