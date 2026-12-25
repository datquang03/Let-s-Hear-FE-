// One graph per player. An element can only be connected to a source node once.
export function createMixer() {
  // Mobile browsers can suspend Web Audio while native media keeps playing.
  // A MediaElementSource cannot be detached again when the page is hidden.
  const native = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const levels = new WeakMap();
  function setVolume(element, volume) {
    if (!native) { element.volume = volume; return; }
    const factor = levels.get(element)?.factor ?? 1;
    levels.set(element, { volume, factor });
    element.volume = Math.min(1, volume * factor);
  }
  let context;
  const slots = new Map();
  function unlock() {
    if (native) {
      try {
        if (navigator.audioSession) navigator.audioSession.type = "playback";
      } catch { /* Optional platform hint. */ }
      return;
    }
    if (!window.AudioContext) return;
    try {
      context ??= new AudioContext();
      if (context.state === "suspended") void context.resume().catch(() => {});
    } catch { /* Native playback remains available. */ }
  }
  function apply(element, db = 0) {
    if (native) {
      const volume = levels.get(element)?.volume ?? element.volume;
      const factor = 10 ** (Math.min(6, db) / 20);
      levels.set(element, { volume, factor });
      element.volume = Math.min(1, volume * factor);
      return false;
    }
    let node = slots.get(element);
    if (!node && db && context?.state === "running" && element.crossOrigin === "anonymous" && element.readyState >= 1) {
      try {
        node = context.createGain();
        node.connect(context.destination);
        context.createMediaElementSource(element).connect(node);
        slots.set(element, node);
      } catch { node?.disconnect(); return false; }
    }
    if (node) node.gain.setTargetAtTime(10 ** (Math.min(6, db) / 20), context.currentTime, .03);
    return Boolean(node);
  }
  function dispose() {
    slots.clear();
    void context?.close();
    context = null;
  }
  return { unlock, apply, dispose, setVolume, isConnected: element => slots.has(element) };
}
