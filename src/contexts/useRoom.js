import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { toast } from "sonner";
import { roomsApi } from "../services/roomsApi";
import songApi from "../services/songApi";

export default function useRoom(account) {
  const [snapshot, set] = useState(null);
  const [loaded, setLoaded] = useState(null);
  const [busy, setBusy] = useState(false);
  const session = useRef(null);
  const room = snapshot?.account === account ? snapshot : null;
  const id = room?._id;
  const songId = room?.queue[0]?.song;
  const host = Boolean(room && room.host === account);
  useEffect(() => {
    const scope = { controller: new AbortController(), current: null };
    session.current = scope;
    queueMicrotask(() => { set(null); setBusy(false); });
    return () => scope.controller.abort();
  }, [account]);

  const disconnect = useCallback(() => {
    session.current.current = null;
    set(null);
  }, []);

  async function request(key, path, body) {
    const scope = session.current;
    const { signal } = scope.controller;
    const write = Boolean(body);
    const entering = !scope.current;
    if (!account || signal.aborted || ((entering || write) && scope.lock)) return;
    if (write || entering) { scope.lock = true; setBusy(true); }
    const sent = Date.now();
    try {
      const result = await roomsApi(key, path, body, signal);
      if (signal.aborted || (!entering && scope.current?._id !== key)) return;
      if (path === "/reactions") return;
      const data = result?.data;
      if (!data) return disconnect();
      if (scope.current && (scope.current._id !== data._id || data.version < scope.current.version ||
        (data.version === scope.current.version && data.serverTime < scope.current.serverTime))) return;
      scope.current = { ...data, account, offset: data.serverTime - (sent + Date.now()) / 2 };
      set(scope.current);
    } catch (error) {
      if (signal.aborted || (!entering && scope.current?._id !== key)) return;
      const status = error.response?.status;
      if (status === 404 && !write) {
        disconnect();
        toast.info("Phòng đã đóng hoặc bạn đã rời phòng.");
      } else if (write || entering) {
        toast.error(status === 409 ? "Phòng vừa thay đổi. Đang đồng bộ lại." : "Không thể hoàn tất yêu cầu phòng nghe.");
        if (!entering && path === "/commands") void request(key, "", null);
      }
    } finally {
      if ((write || entering) && !signal.aborted) { scope.lock = false; setBusy(false); }
    }
  }

  const reload = useEffectEvent(() => {
    if (id && session.current.current?._id === id) void request(id, "", null);
  });
  useEffect(() => {
    if (!id) return;
    let timer;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => reload(), 160);
    };
    function changed({ detail }) {
      if (!detail) return refresh();
      if (detail.roomId !== id) return;
      if (detail.action === "CLOSE") return disconnect();
      if (detail.action === "REACTION") return toast(detail.reaction?.emoji);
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
  }, [id, disconnect]);

  useEffect(() => {
    if (!songId) return;
    const controller = new AbortController();
    songApi.getSongById(songId, { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setLoaded(data);
    }).catch(() => { if (!controller.signal.aborted) toast.error("Không thể tải bài trong phòng."); });
    return () => controller.abort();
  }, [songId, account]);

  return {
    room, host, busy, disconnect, track: loaded?._id === songId ? loaded : null,
    enter: (key, invite) => request(key, invite ? "/join" : "", invite ? { invite } : key ? null : {}),
    command: (action, fields = {}) => request(id, "/commands", { action, version: room.version, ...fields }),
    react: emoji => request(id, "/reactions", { emoji })
  };
}
