import { chatEvents, forwardChat } from "../services/roomChatApi";
import { signalRoomConnection } from "../services/roomsApi";
import useNotificationSound from "./useNotificationSound";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { getMediaUrl } from "../utils/mediaUrl";
import { AtSign, MessageCircle, Heart, Pin, Bookmark, Share2, SlidersHorizontal, Play, Bell, CheckCheck, Trash2, Volume2, VolumeX } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { io } from "socket.io-client";
import { apiBaseUrl } from "../config/apiBaseUrl";
import useAuth from "../contexts/useAuth";
import { notificationApi } from "../services/songApi";
import { getErrorMessage } from "../utils/errorHandler";
import useSongRequest from "../pages/songs/useSongRequest";

const events = { mention: "đã nhắc đến bạn trong bình luận", reply: "đã trả lời bình luận", reaction: "đã thả cảm xúc", pinned: "đã ghim bình luận",
  playlist_saved: "đã lưu playlist", playlist_shared: "đã chia sẻ playlist với bạn" };
const dates = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });

const icons = { mention:AtSign, reply:MessageCircle, reaction:Heart, pinned:Pin, playlist_saved:Bookmark, playlist_shared:Share2 };
const relative = new Intl.RelativeTimeFormat("vi-VN", { numeric:"auto" });
function since(date) {
  const seconds = Math.max(0,(Date.now() - Date.parse(date))/1000);
  for (const [unit,size] of [["day",86400],["hour",3600],["minute",60]]) {
    if (seconds >= size) return relative.format(-Math.floor(seconds/size),unit);
  }
  return "Vừa xong";
}

function SoundControls({ sound }) {
  const [show, setShow] = useState(false);
  const Icon = sound.enabled ? Volume2 : VolumeX;
  return <>
    <button title={sound.enabled ? "Tắt âm báo" : "Bật âm báo"} aria-label="Âm báo" aria-pressed={sound.enabled}
      onClick={() => sound.update({ enabled:!sound.enabled })}><Icon key={String(sound.enabled)} size={18}/></button>
    <button aria-label="Cài đặt âm báo" title="Cài đặt âm báo" aria-expanded={show} onClick={() => setShow(!show)}><SlidersHorizontal size={17}/></button>
    {show && <div className="bell-settings">
      <label>Âm lượng
        <input type="range" min="0" max="100" value={Math.round(sound.volume*100)} onChange={e => sound.update({ volume:e.target.valueAsNumber/100 })}/>
        {Math.round(sound.volume*100)}%
      </label>
      <label><input type="checkbox" checked={sound.reduceWhilePlaying} disabled={sound.muteWhilePlaying}
        onChange={e => sound.update({ reduceWhilePlaying:e.target.checked })}/>Giảm âm báo khi nghe nhạc</label>
      <label><input type="checkbox" checked={sound.muteWhilePlaying}
        onChange={e => sound.update({ muteWhilePlaying:e.target.checked })}/>Tắt âm báo khi nghe nhạc</label>
      <button onClick={sound.preview} disabled={!sound.volume}><Play size={14}/>Nghe thử</button>
    </div>}
  </>;
}

function Notice({ item, busy, remove, visit }) {
  const Icon = icons[item.type] ?? Bell;
  const name = item.actor?.username || "Thành viên";
  const avatar = getMediaUrl(item.actor?.avatar);
  const query = item.comment ? "?commentId=" + encodeURIComponent(item.comment) : "";
  const target = item.playlist ? "/playlists/" + item.playlist : "/songs/" + item.song + query + "#song-comments";
  return <article data-unread={!item.readAt}>
    <Link to={target} onClick={visit}>
      <span className="bell-avatar" aria-hidden="true">{Array.from(name)[0]}
        {avatar && <img src={avatar} loading="lazy" alt="" onError={e => { e.currentTarget.hidden = true; }}/>}
        <Icon size={18}/>
      </span>
      <span>{!item.readAt && <span className="sr-only">Chưa đọc. </span>}<strong>{name}</strong> {events[item.type]}{item.icon ? " "+item.icon : "."}
        <small><time dateTime={item.createdAt} title={dates.format(new Date(item.createdAt))}>{since(item.createdAt)}</time></small>
      </span>
    </Link>
    <button aria-label={"Xóa thông báo từ " + name} disabled={busy} onClick={remove}><Trash2 size={16}/></button>
  </article>;
}

function Inbox({ count, revision, refresh, close, sound }) {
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
      <button disabled={busy || !count} onClick={() => act(notificationApi.readAll,true)}><CheckCheck size={16}/> Đọc tất cả</button>
    </header>
    <div className="bell-tools">
      <button aria-pressed={!unread} onClick={() => { setUnread(false); setPage(1); }}>Tất cả</button>
      <button aria-pressed={unread} onClick={() => { setUnread(true); setPage(1); }}>Chưa đọc · {count}</button>
      <SoundControls sound={sound}/>
    </div>
    {pending ? <div className="bell-loading" role="status" aria-label="Đang tải thông báo"><i/><i/><i/></div> :
      message ? <p role="alert">{message} <button onClick={retry}>Thử lại</button></p> :
      response.data.length === 0 ? <p>{unread ? "Bạn đã đọc hết thông báo." : "Chưa có thông báo nào."}</p> :
      response.data.map(item => <Notice key={item._id} item={item} busy={busy}
        remove={() => act(() => notificationApi.remove(item._id))} visit={() => {
          close();
          if (!item.readAt) notificationApi.read(item._id).then(refresh).catch(error => toast.error(getErrorMessage(error)));
        }}/>)}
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
  const sound = useNotificationSound(accountId);
  const ring = useEffectEvent(id => sound.ring(id));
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
    const onNew = event => { if (!controller.signal.aborted) ring(event?.id); };
    const onRoomMessage = ({detail}) => {
      if(detail?.account===accountId && detail.payload?.roomId && detail.payload?.messageId)
        ring("room-chat:"+detail.payload.roomId+":"+detail.payload.messageId);
    };
    socket.on("notifications:new", onNew);
    chatEvents.addEventListener("message-notification",onRoomMessage,{signal:controller.signal});
    socket.on("connect", syncNotifications);
    socket.on("notifications:changed", syncNotifications);
    const notifyRoom = detail => window.dispatchEvent(new CustomEvent("listening-room", { detail }));
    const reconnectRoom = () => signalRoomConnection(true);
    const disconnected = () => signalRoomConnection(false);
    socket.on("disconnect", disconnected);
    const chat = payload => forwardChat("chat",accountId,payload);
    const poll=payload=>forwardChat("poll",accountId,payload);
    const recap=payload=>forwardChat("recap",accountId,payload);
    socket.on("room:poll",poll);
    socket.on("room:recap",recap);
    const mascot=payload=>forwardChat("mascot",accountId,payload);
    socket.on("room:mascot:message",mascot);
    const presence = payload => forwardChat("presence",accountId,payload);
    socket.on("room:presence",presence);
    const typing = payload => forwardChat("typing",accountId,payload);
    socket.on("room:chat",chat);
    socket.on("room:typing",typing);
    socket.on("room:changed", notifyRoom);
    socket.on("connect", reconnectRoom);
    socket.connect();
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (import.meta.env.PROD || !socket.connected) refresh();
      if (!socket.active) socket.connect();
    }, 30000);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible" && !socket.connected) refresh();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      socket.off("notifications:new", onNew);
      chatEvents.removeEventListener("message-notification",onRoomMessage);
      socket.off("connect", syncNotifications);
      socket.off("notifications:changed", syncNotifications);
      controller.abort();
      socket.off("room:chat",chat);
      socket.off("room:poll",poll);
      socket.off("room:recap",recap);
      socket.off("room:mascot:message",mascot);
      socket.off("room:presence",presence);
      socket.off("room:typing",typing);
      socket.off("room:changed", notifyRoom);
      socket.off("connect", reconnectRoom);
      socket.off("disconnect", disconnected);
      socket.disconnect();
      disconnected();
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
    {open && <section data-lenis-prevent aria-label="Thông báo">
      <Inbox count={count} sound={sound} revision={revision} refresh={refresh} close={() => { root.current.open = false; }}/>
    </section>}
  </details>;
}
