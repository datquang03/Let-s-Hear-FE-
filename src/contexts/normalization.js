// One graph per player. An element can only be connected to a source node once.
export function createMixer() {
  let context;
  const slots = new Map();
  function unlock() {
    if (!window.AudioContext) return;
    try {
      context ??= new AudioContext();
      if (context.state === "suspended") void context.resume().catch(() => {});
    } catch { /* Native playback remains available. */ }
  }
  function apply(element, db = 0) {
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
  return { unlock, apply, dispose };
}
