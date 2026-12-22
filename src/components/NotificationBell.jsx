import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { io } from "socket.io-client";
import { apiBaseUrl } from "../config/apiBaseUrl";
import useAuth from "../contexts/useAuth";
import { notificationApi } from "../services/songApi";
import { getErrorMessage } from "../utils/errorHandler";
import useSongRequest from "../pages/songs/useSongRequest";

const events = { reply: "đã trả lời bình luận", reaction: "đã thả cảm xúc", pinned: "đã ghim bình luận",
  playlist_saved: "đã lưu playlist", playlist_shared: "đã chia sẻ playlist với bạn" };
const dates = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });

function Inbox({ revision, refresh, close }) {
  const [page, setPage] = useState(1);
  const [unread, setUnread] = useState(false);
  const [busy, setBusy] = useState(false);
  const request = useCallback(signal => notificationApi.list({ page, unread: unread || undefined }, signal), [page, unread]);
  const { response, pending, message, retry } = useSongRequest(request, revision);
  async function act(task, all = false) {
    setBusy(true);
    try {
      await task();
      if (all) setPage(1);
      else if (response?.data.length === 1) setPage(Math.max(1,page - 1));
      refresh();
    } catch (error) { toast.error(getErrorMessage(error)); }
    finally { setBusy(false); }
  }
  return <>
    <header><h2>Thông báo</h2>
      <button disabled={busy} onClick={() => act(notificationApi.readAll,true)}><CheckCheck size={16}/> Đọc tất cả</button>
    </header>
    <button aria-pressed={unread} onClick={() => { setUnread(!unread); setPage(1); }}>Chỉ hiện chưa đọc</button>
    {pending ? <p role="status">Đang tải…</p> : message ? <p role="alert">{message} <button onClick={retry}>Thử lại</button></p> :
      response.data.length === 0 ? <p>Không có thông báo nào.</p> :
      response.data.map(item => <article key={item._id} data-unread={!item.readAt}>
        <Link to={item.playlist ? "/playlists/" + item.playlist : "/songs/" + item.song + "#song-comments"}
          onClick={() => {
            close();
            if (!item.readAt) notificationApi.read(item._id).then(refresh).catch(error => toast.error(getErrorMessage(error)));
          }}>
          <strong>{item.actor?.username || "Thành viên"}</strong> {events[item.type]} {item.icon}
          <small>{dates.format(new Date(item.createdAt))}</small>
        </Link>
        <button aria-label="Xóa thông báo" disabled={busy} onClick={() => act(() => notificationApi.remove(item._id))}><Trash2 size={16}/></button>
      </article>)}
    {(page > 1 || response?.pagination.pages > 1) && <footer>
      <button disabled={page === 1 || pending} onClick={() => setPage(page-1)}>Trước</button>{page}
      <button disabled={pending || !(page < response?.pagination.pages)} onClick={() => setPage(page+1)}>Sau</button>
    </footer>}
  </>;
}

export default function NotificationBell() {
  const [count, setCount] = useState(0);
  const [revision, setRevision] = useState(0);
  const [open, setOpen] = useState(false);
  const [countIncreased, setCountIncreased] = useState(false);
  const root = useRef(null);
  const countRef = useRef(0);
  const hasInitialCount = useRef(false);
  const pulseTimer = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const accountId = currentUser?._id ?? currentUser?.id;
  const refresh = useCallback(() => setRevision(n => n+1), []);
  useEffect(() => {
    if (location.pathname === "/library" && new URLSearchParams(location.search).get("tab") === "inbox") {
      root.current.open = true;
      navigate("/library", {replace:true});
    }
  }, [location, navigate]);
  useEffect(() => {
    if (!accountId) return undefined;
    const origin = import.meta.env.VITE_SOCKET_URL?.trim() || (import.meta.env.PROD
      ? "https://letshearbe.vercel.app"
      : new URL(apiBaseUrl, window.location.href).origin);
    const controller = new AbortController();
    const socket = io(origin, {
      path: "/socket.io/",
      transports: ["websocket"],
      auth: async done => {
        try {
          const { ticket } = await notificationApi.socketTicket();
          if (!controller.signal.aborted) done({ ticket });
        } catch {
          if (!controller.signal.aborted) done({});
        }
      },
      withCredentials: true,
      autoConnect: false,
      reconnection: true,
    });
    const syncNotifications = () => refresh();
    socket.on("connect", syncNotifications);
    socket.on("notifications:changed", syncNotifications);
    const notifyRoom = detail => window.dispatchEvent(new CustomEvent("listening-room", { detail }));
    const reconnectRoom = () => notifyRoom(null);
    socket.on("room:changed", notifyRoom);
    socket.on("connect", reconnectRoom);
    socket.connect();
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (!socket.connected) {
        refresh();
        if (!socket.active) socket.connect();
      }
    }, 30000);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible" && !socket.connected) refresh();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      socket.off("connect", syncNotifications);
      socket.off("notifications:changed", syncNotifications);
      controller.abort();
      socket.off("room:changed", notifyRoom);
      socket.off("connect", reconnectRoom);
      socket.disconnect();
    };
  }, [accountId, refresh]);
  useEffect(() => {
    if (!accountId) return undefined;
    const controller = new AbortController();
    notificationApi.count(controller.signal).then(({data}) => {
      if (controller.signal.aborted) return;
      const nextCount = Math.max(0, Number(data?.count) || 0);
      if (hasInitialCount.current && nextCount > countRef.current) {
        setCountIncreased(true);
        window.clearTimeout(pulseTimer.current);
        pulseTimer.current = window.setTimeout(() => setCountIncreased(false), 650);
      }
      hasInitialCount.current = true;
      countRef.current = nextCount;
      setCount(nextCount);
    }).catch(() => { /* Keep the last known count while offline. */ });
    return () => controller.abort();
  }, [accountId, revision]);
  useEffect(() => () => window.clearTimeout(pulseTimer.current), []);
  useEffect(() => {
    if (!open) return;
    const node = root.current;
    function dismiss(event) {
      if (!node.contains(event.target)) node.open = false;
    }
    function escape(event) {
      if (event.key === "Escape") {
        node.open = false;
        node.querySelector("summary").focus();
      }
    }
    document.addEventListener("pointerdown",dismiss);
    document.addEventListener("keydown",escape);
    return () => {
      document.removeEventListener("pointerdown",dismiss);
      document.removeEventListener("keydown",escape);
    };
  }, [open]);
  return <details className="site-bell" data-count-increased={countIncreased} ref={root} onToggle={e => {
    setOpen(e.currentTarget.open);
    if (e.currentTarget.open) refresh();
  }}>
    <summary aria-label={"Thông báo, " + count + " chưa đọc"} title="Thông báo">
      <Bell size={21}/>{count > 0 && <b>{count > 99 ? "99+" : count}</b>}
    </summary>
    {open && <section aria-label="Thông báo">
      <Inbox revision={revision} refresh={refresh} close={() => { root.current.open = false; }}/>
    </section>}
  </details>;
}
