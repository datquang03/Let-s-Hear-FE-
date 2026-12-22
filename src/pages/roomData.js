import { useEffect, useState } from "react";
import songApi from "../services/songApi";
import userApi from "../services/userApi";
import { roomsApi } from "../services/roomsApi";

const loaders = {
  member: (id,signal) => userApi.get(id,signal),
  song: (id,signal) => songApi.getSongById(id,{signal}),
  room: (id,signal) => roomsApi(id,"",null,signal).then(({data}) => ({
    data:{ playing:data.playing, count:data.members.length, song:data.queue[0]?.song }
  }))
};

// Keep metadata local to the mounted room. Voting and polling keep the same keys.
export function useDetails(kind, ids) {
  const key = [...new Set(ids.filter(Boolean))].sort().join(",");
  const [records,set] = useState({});
  const missing = key.split(",").filter(id => id && !(id in records)).join(",");
  useEffect(() => {
    if (!missing) return;
    const controller = new AbortController();
    const { signal } = controller;
    const pending = missing.split(",");
    const results = {};
    async function worker() {
      while (pending.length && !signal.aborted) {
        const id = pending.shift();
        try { results[id] = (await loaders[kind](id,signal)).data; }
        catch { results[id] = null; }
      }
    }
    Promise.all(Array.from({length:3},worker)).then(() => {
      if (signal.aborted) return;
      set(old => Object.fromEntries(key.split(",").map(id => [id,id in old ? old[id] : results[id]])));
    });
    return () => controller.abort();
  },[kind,key,missing]);
  return records;
}
