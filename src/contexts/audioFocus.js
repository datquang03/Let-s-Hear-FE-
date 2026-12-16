// Focus only ever pauses other sources. Releasing it never resumes old audio.
const listeners = new Map();

export function registerAudioSource(source, pause) {
  listeners.set(source, pause);
  return () => { listeners.delete(source); };
}

export function requestAudioFocus(source) {
  for (const [name, pause] of listeners) {
    if (source !== name) pause();
  }
}
