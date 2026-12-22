import { playbackApi } from "../services/playbackApi";
import { snapshotOf, token } from "./playbackContract";

function device() {
  try {
    const key = "letshear:device";
    const id = localStorage.getItem(key) || token();
    localStorage.setItem(key, id);
    return id;
  } catch { return token(); }
}

export function sessionSync(account, status) {
  const deviceId = device();
  const controller = new AbortController();
  const { signal } = controller;
  let version, blocked = false, pending, writing = false, timer, active = false;
  const notify = value => { if (!signal.aborted) status(value); };
  async function read() {
    const { data } = await playbackApi.read(signal);
    version = data?.version ?? null;
    return data;
  }
  async function conflict() {
    pending = null;
    blocked = true;
    try { await read(); } catch { version = undefined; }
    notify("conflict");
  }
  async function flush() {
    if (!pending || blocked || writing || signal.aborted || version === undefined) return;
    writing = true;
    const body = pending;
    pending = null;
    try {
      const { data } = await playbackApi.save({ ...body, version }, signal);
      version = data.version;
      notify("saved");
    } catch (error) {
      if (!signal.aborted) {
        const code = error.response?.status;
        if (!code || code === 409 || code >= 500) await conflict();
        else {
          blocked = true;
          notify("offline");
        }
      }
    } finally {
      writing = false;
      if (pending && !blocked) schedule();
    }
  }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(flush, 1000);
  }
  return {
    account, signal,
    async open() {
      try {
        const data = await read();
        if (pending) schedule();
        return data;
      } catch { notify("offline"); return undefined; }
    },
    takeControl() { active = true; },
    update(state, position, volume) {
      if (!active || blocked || signal.aborted || state.owner !== account || !state.current) return;
      pending = snapshotOf(state, deviceId, position, volume);
      schedule();
    },
    async reclaim() {
      if (writing) return;
      await read();
      blocked = false;
      active = true;
      notify("ready");
    },
    async clear() {
      if (writing) return false;
      pending = null;
      clearTimeout(timer);
      try {
        if (version === undefined || blocked) return false;
        if (version) await playbackApi.clear(version, signal);
        version = null;
        active = false;
        notify("ready");
        return true;
      } catch {
        if (!signal.aborted) await conflict();
        return false;
      }
    },
    stop() { active = false; pending = null; clearTimeout(timer); },
    dispose() { controller.abort(); clearTimeout(timer); }
  };
}
