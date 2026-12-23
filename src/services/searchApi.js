import { send } from "./playbackApi";

export const validTerm = q => q.length <= 80 && /[\p{L}\p{N}]/u.test(q);
export const searchApi = {
  find: (q, suggest, signal, limit = 10) => send("get", suggest ? "/search/suggestions" : "/search", undefined, signal, false, { q, limit: suggest ? 5 : limit }),
  list: (kind, signal) => send("get", "/search/" + kind, undefined, signal, false, { limit: 10 }),
  save: (q, signal) => send("post", "/search/history", { q }, signal, false),
  remove: (id, signal) => send("delete", "/search/history" + (id ? "/" + id : ""), undefined, signal, false)
};
