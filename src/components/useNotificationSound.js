import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useMusicPlayer } from "../contexts/musicPlayerContext";
import { chime, claim, level, readSettings } from "../utils/notificationSound";

function read(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

// NotificationBell is keyed by account. Each mount owns its audio and pending jobs.
export default function useNotificationSound(accountId) {
  const key = "letshear:notification-settings:" + accountId;
  const ledger = "letshear:notification-events:" + accountId;
  const legacy = "letshear:bell:" + accountId;
  const { playing } = useMusicPlayer();
  const [settings, set] = useState(() => readSettings(read(key), read(legacy)));
  const latest = useRef(null);
  const audio = useRef(null);
  const memory = useRef(null);
  const jobs = useRef(new Map());
  const lastTone = useRef(-Infinity);
  useLayoutEffect(() => { latest.current = { settings, playing }; }, [settings, playing]);

  function update(patch) {
    const next = { ...settings, ...patch };
    set(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* session only */ }
  }
  function unlock() {
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      audio.current ??= new Context();
      if (audio.current.state !== "running") return audio.current.resume();
    } catch { /* visual feedback is independent */ }
  }
  useEffect(() => {
    if (!accountId) return;
    const pending = jobs.current;
    const gesture = () => unlock()?.catch(() => {});
    const sync = e => {
      if (e.key === key) set(readSettings(e.newValue, read(legacy)));
    };
    window.addEventListener("storage", sync);
    window.addEventListener("pointerup", gesture);
    window.addEventListener("keydown", gesture);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("pointerup", gesture);
      window.removeEventListener("keydown", gesture);
      pending.forEach(timer => clearTimeout(timer));
      pending.clear();
      audio.current?.close().catch(() => {});
      audio.current = null;
    };
  }, [accountId, key, legacy]);

  function play(ctx, volume) {
    if (!volume || ctx !== audio.current || ctx?.state !== "running" || performance.now() - lastTone.current < 600) return;
    lastTone.current = performance.now();
    chime(ctx, volume);
  }
  async function preview() {
    try {
      await unlock();
      play(audio.current, settings.volume);
    } catch { /* autoplay denied */ }
  }
  function ring(id) {
    const ctx = audio.current;
    const pending = jobs.current;
    if (!id || typeof id !== "string" || id.length > 128 || pending.has(id) || ctx?.state !== "running") return;
    if (pending.size >= 128) return;
    const received = performance.now();
    const audible = level(latest.current.settings, latest.current.playing) > 0;
    const task = () => {
      if (audio.current !== ctx || ctx.state !== "running") return;
      let previous = memory.current;
      try { previous = JSON.parse(read(ledger)) ?? previous; } catch { /* local cache */ }
      const next = claim(previous, id, Date.now());
      if (!next) return;
      memory.current = next;
      try { localStorage.setItem(ledger, JSON.stringify(next)); } catch { /* local cache */ }
      const current = latest.current;
      if (next.ring && audible && performance.now() - received < 1200) play(ctx, level(current.settings, current.playing));
    };
    // Give the tab actually playing music first say about ducking or muting.
    const delay = latest.current.playing ? 0 : document.hasFocus() ? 60 : 200;
    pending.set(id, setTimeout(() => {
      pending.delete(id);
      if (navigator.locks) void navigator.locks.request(ledger, task).catch(() => {});
      else task();
    }, delay));
  }
  return { ...settings, update, preview, ring };
}
