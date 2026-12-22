import { send } from "./playbackApi";

export function roomsApi(id = "", path = "", body, signal) {
  const url = "/rooms" + (id ? "/" + encodeURIComponent(id) : "") + path;
  return send(body ? "post" : "get", url, body, signal, false);
}
