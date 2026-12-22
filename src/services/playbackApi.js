import api from "./api";

const session = "/me/playback-session";
const songs = "/songs/me/";
let blockedUntil = 0;

export async function send(method, url, data, signal, retry = true, params) {
  if (Date.now() < blockedUntil) throw Object.assign(new Error("Quota"), { response: { status: 429 } });
  try {
    const result = await api.request({ method, url, data, params, signal, timeout: 10000 });
    return result.data;
  } catch (error) {
    const status = error.response?.status;
    if (status === 429) blockedUntil = (Math.floor(Date.now() / 60000) + 1) * 60000;
    if (!retry || signal?.aborted || (status && status < 500)) throw error;
    await new Promise(resolve => setTimeout(resolve, 850));
    if (signal?.aborted) throw error;
    return send(method, url, data, signal, false, params);
  }
}

export const playbackApi = {
  radio: (id, body, signal) => send("post", "/songs/" + id + "/radio", body, signal),
  smart: (body, signal) => send("post", songs + "smart-shuffle", body, signal),
  mix: (kind, signal) => send("post", songs + "mixes/" + kind, { limit: 20 }, signal),
  rotation: signal => send("get", songs + "recommendations", undefined, signal, false, { limit: 20 }),
  recommend: (body, signal) => send("post", songs + "recommendations/context", body, signal),
  event: (body, signal) => send("post", songs + "playback-events", body, signal),
  hidden: (page, signal) => send("get", songs + "not-interested", undefined, signal, true, { page, limit: 20 }),
  hide: (id, hide, signal) => send(hide ? "put" : "delete", "/songs/" + id + "/not-interested", hide ? {} : undefined, signal),
  read: signal => send("get", session, undefined, signal),
  save: (body, signal) => send("put", session, body, signal, false),
  clear: (version, signal) => send("delete", session, { version }, signal, false),
  order: (id, tracks, signal) => send("put", "/songs/album/" + id + "/order", { tracks }, signal, false)
};
