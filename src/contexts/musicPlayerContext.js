import { createContext, useContext, useSyncExternalStore } from "react";

export const MusicPlayerContext = createContext(null);
export const useMusicPlayer = () => useContext(MusicPlayerContext);

export function createClock() {
  let value = 0;
  const listeners = new Set();
  return {
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    read: () => value,
    set(time) {
      value = time;
      listeners.forEach(fn => fn());
    }
  };
}

export function usePosition() {
  const { clock } = useMusicPlayer();
  return useSyncExternalStore(clock.subscribe, clock.read);
}
