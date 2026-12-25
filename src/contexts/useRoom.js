import { submitOrder, orderError } from "./roomReorder";
import { markEnded, flushEnded } from "./roomEnd";
import {reactionWindow} from "./roomSocial";
import {token} from "./playbackContract";
import { roomChanges, reactionBudget, remoteReaction } from "./partyEvents";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { toast } from "sonner";
import { roomsApi, roomConnected } from "../services/roomsApi";
import songApi from "../services/songApi";

export default function useRoom(account) {
  const [snapshot, set] = useState(null);
  const [loaded, setLoaded] = useState(null);
  const [busy, setBusy] = useState(false);
  const [enteringMode, setEntering] = useState("");
  const [issue, setIssue] = useState("");
  const [synced, setSynced] = useState(false);
  const [failedSong, setFailedSong] = useState("");
  const [retry, setRetry] = useState(0);
  const [events] = useState(() => new EventTarget());
  const localTaps=useRef(new Set());
  const session = useRef(null);
  const room = snapshot?.account === account ? snapshot : null;
  const id = room?._id;
  const songId = room?.queue[0]?.song;
  const host = Boolean(room && room.host === account);
  useEffect(() => {
    const scope = { controller: new AbortController(), current: null, cooldowns:new Map(), allowReaction: reactionBudget() };
    session.current = scope;
    queueMicrotask(() => { set(null); setBusy(false); setEntering(""); setIssue(""); setSynced(false); setLoaded(null); });
    return () => scope.controller.abort();
  }, [account]);

  const disconnect = useCallback(() => {
    session.current.current = null;
    session.current.epoch = (session.current.epoch ?? 0) + 1;
    setSynced(false);
    set(null);
  }, []);

  const publish = useCallback((roomId, event) => {
    const detail = { ...event, roomId, time:Date.now(), id:crypto.randomUUID?.() ?? performance.now()+"-"+Math.random() };
    events.dispatchEvent(new CustomEvent("activity", { detail }));
  }, [events]);

  async function request(key, path, body, autoEnd) {
    const scope = session.current;
    const { signal } = scope.controller;
    const epoch = scope.epoch;
    const write = Boolean(body);
    const entering = !scope.current;
    const exclusive = entering || (write && path !== "/reactions");
    if (!account || signal.aborted || (exclusive && scope.lock)) return;
    if (exclusive) { scope.lock = true; setBusy(true); }
    if (entering) {
      setIssue("");
      setEntering(!key ? "create" : path ? "join" : key);
    }
    const sent = Date.now();
    try {
      const send = payload => roomsApi(key, path, payload, signal);
      const result = body?.action === "REORDER"
        ? await submitOrder(send, room, body, signal)
        : await send(body);
      if (signal.aborted || epoch !== scope.epoch || (!entering && scope.current?._id !== key)) return;
      if (path === "/reactions") return true;
      const data = result?.data;
      if (!data) { disconnect(); return true; }
      if (scope.current && (scope.current._id !== data._id || data.version < scope.current.version ||
        (data.version === scope.current.version && data.serverTime < scope.current.serverTime))) return true;
      for (const change of roomChanges(scope.current,data)) publish(data._id, change);
      const forceSeek = body?.action === "SEEK" || scope.seekVersion === data.version;
      scope.seekVersion = null;
      scope.current = { ...data, account, forceSeek, offset: data.serverTime - (sent + Date.now()) / 2 };
      set(scope.current);
      if (entering || !write) setSynced(roomConnected());
      return true;
    } catch (error) {
      if (signal.aborted || epoch !== scope.epoch || (!entering && scope.current?._id !== key)) return;
      const status = error.response?.status;
      if (path === "/reactions") {
        toast.error("Chưa gửi được cảm xúc tới phòng.", {id:"party-reaction"});
        return false;
      }
      if (entering) {
        setIssue(status === 409 ? (key ? "Phòng đã đầy. Hãy thử một phòng khác." : "Bạn đã có 5 phòng đang mở.") :
          status === 403 ? "Bạn không có quyền tham gia phòng này." :
          status === 401 ? "Hãy đăng nhập lại để nghe chung." :
          status === 404 || status === 400 ? "Lời mời không hợp lệ hoặc phòng đã đóng hay hết hạn." :
          status === 429 ? "Quá nhiều yêu cầu. Vui lòng thử lại sau." : "Chưa thể kết nối. Hãy kiểm tra mạng và thử lại.");
        return false;
      }
      if (!write) setSynced(false);
      if (status === 404 && !write) {
        disconnect();
        toast.info("Phòng đã đóng hoặc bạn đã rời phòng.");
      } else if (write) {
        const refreshed = path === "/commands" && await request(key, "", null);
        if (refreshed && autoEnd?.retry && status === 409) {
          scope.pendingEnd = { ...autoEnd, retry: false };
          return;
        }
        const albumError = body?.action === "ADD_ALBUM" && [400,404,409].includes(status) && error.response?.data?.message;
        if (body?.action === "REORDER") toast.error(orderError(status, error.response?.data?.message));
        else toast.error(albumError || (status === 409 ? "Phòng vừa thay đổi. Đang đồng bộ lại." : "Không thể hoàn tất yêu cầu phòng nghe."));
      }
    } finally {
      if (exclusive && !signal.aborted) {
        scope.lock = false;
        setBusy(false);
        if (entering) setEntering("");
        void flushEnded(scope, request);
      }
    }
  }

  const reload = useEffectEvent(() => {
    if (id && session.current.current?._id === id) void request(id, "", null);
  });
  useEffect(() => {
    if (!id) return;
    const accept=reactionWindow();
    let timer;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => reload(), 160);
    };
    function changed({ detail }) {
      if (detail?.connection !== undefined) {
        setSynced(false);
        if (detail.connection) refresh();
        return;
      }
      if (!detail) return refresh();
      if (detail.roomId !== id) return;
      if (detail.action === "SEEK") session.current.seekVersion = detail.version;
      if (detail.action === "CLOSE") return disconnect();
      if (detail.action === "REACTION") {
        const r=detail.reaction;
        const current=session.current.current;
        if(!current) return;
        if(r?.eventId){
          const combo=accept(r,current.queue[0]?._id??null,Date.now()+current.offset);
          if(combo===null) return;
          events.dispatchEvent(new CustomEvent("confirmed",{detail:{roomId:id,confirmed:true,combo,emoji:r.emoji}}));
          if(r.user===account && !localTaps.current.has(r.clientReactionId)) publish(id,r);
        }
        if (remoteReaction(r,account)) publish(id,r);
        return;
      }
      if (detail.version > session.current.current?.version || ["KICK", "LEAVE"].includes(detail.action)) refresh();
    }
    const visible = () => { if (!document.hidden) refresh(); };
    window.addEventListener("listening-room", changed);
    document.addEventListener("visibilitychange", visible);
    const poll = setInterval(() => reload(), 20000);
    return () => {
      clearTimeout(timer); clearInterval(poll);
      window.removeEventListener("listening-room", changed);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [id, disconnect, account, publish,events]);

  useEffect(() => {
    if (!songId) return;
    const controller = new AbortController();
    songApi.getSongById(songId, { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setLoaded(data);
    }).catch(() => { if (!controller.signal.aborted) setFailedSong(songId); });
    return () => controller.abort();
  }, [songId, account, retry]);

  return {
    room, host, busy, disconnect, enteringMode, issue, synced, failed: !!songId && failedSong === songId && loaded?._id !== songId,
    retry: () => { setFailedSong(""); setRetry(n => n+1); },
    track: loaded?._id === songId ? loaded : null,
    enter: (key, invite) => request(key, invite ? "/join" : "", invite ? { invite } : key ? null : {}),
    command: (action, fields = {}) => request(id, "/commands", { action, version: room.version, ...fields }),
    trackEnded() {
      const scope = session.current;
      markEnded(scope, room);
      return flushEnded(scope, request);
    },
    events,
    react(emoji,origin) {
      const scope = session.current;
      if (!id || scope.current?._id !== id) return;
      const key=id+emoji;
      const now=performance.now();
      if(now<(scope.cooldowns.get(key)||0)) return;
      scope.cooldowns.set(key,now+2000);
      const clientReactionId=token();
      localTaps.current.add(clientReactionId);
      if(localTaps.current.size>120) localTaps.current.delete(localTaps.current.values().next().value);
      publish(id,{ user:account, emoji,origin });
      if (scope.allowReaction(Date.now())) void request(id,"/reactions",{emoji,clientReactionId});
      else if (Date.now() - (scope.lastNotice ?? 0) > 5000) {
        scope.lastNotice = Date.now();
        toast.info("Đã đạt hạn mức cảm xúc. Hiệu ứng tạm thời chỉ hiện trên máy bạn.", {id:"party-limit"});
      }
    }
  };
}
