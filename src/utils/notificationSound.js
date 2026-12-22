export function readSettings(raw, legacy) {
  let value;
  try { value = JSON.parse(raw); } catch { /* fall back to legacy */ }
  return {
    enabled: typeof value?.enabled === "boolean" ? value.enabled : legacy !== "off",
    volume: Number.isFinite(value?.volume) ? Math.max(0, Math.min(1, value.volume)) : .25,
    reduceWhilePlaying: value?.reduceWhilePlaying !== false,
    muteWhilePlaying: value?.muteWhilePlaying === true
  };
}

export function level(settings, playing) {
  if (!settings.enabled || (playing && settings.muteWhilePlaying)) return 0;
  return settings.volume * (playing && settings.reduceWhilePlaying ? .5 : 1);
}

// Store silent events inside a burst too, so a replay cannot ring later.
export function claim(state, id, now) {
  const ids = Array.isArray(state?.ids) ? state.ids : [];
  if (!id || typeof id !== "string" || id.length > 128 || ids.includes(id)) return null;
  const ring = !Number.isFinite(state?.last) || now - state.last >= 1200 || now < state.last;
  return { ring, ids: [...ids.slice(-127), id], last: ring ? now : state.last };
}

export function chime(ctx, volume) {
  for (const [hz, delay, weight] of [[659.25, 0, 1], [987.77, .115, .68]]) {
    const tone = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + delay;
    tone.frequency.value = hz;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(.16 * volume * weight, start + .018);
    gain.gain.exponentialRampToValueAtTime(.00001, start + .44);
    tone.connect(gain).connect(ctx.destination);
    tone.onended = () => { tone.disconnect(); gain.disconnect(); };
    tone.start(start);
    tone.stop(start + .46);
  }
}
