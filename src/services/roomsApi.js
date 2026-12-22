import { send } from "./playbackApi";

export function roomsApi(id = "", path = "", body, signal) {
  const url = "/rooms" + (id ? "/" + encodeURIComponent(id) : "") + path;
  return send(body ? "post" : "get", url, body, signal, false);
}

let connected = false;
export function roomConnected() { return connected; }
export function signalRoomConnection(value) {
  connected = value;
  window.dispatchEvent(new CustomEvent("listening-room", { detail: { connection: value } }));
}
