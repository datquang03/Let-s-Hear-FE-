import { mentionCount, resolvedTags, tag } from "../../utils/mentions";
import { toast } from "sonner";
import MentionInput from "./MentionInput";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { createPortal } from "react-dom";
import { Ellipsis, MessageCircle, SmilePlus } from "lucide-react";
import OnlineDot from "../../components/OnlineDot";
import useAuth from "../../contexts/useAuth";
import songApi, { commentApi } from "../../services/songApi";
import { getErrorMessage } from "../../utils/errorHandler";
import { getMediaUrl } from "../../utils/mediaUrl";
import useSongRequest from "./useSongRequest";
import "./song-comments.css";

const limit = 20;
const dates = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });

function Composer({ songId, parent, onPosted, replyTo, hidden }) {
  const [draft, setDraft] = useState(() => replyTo ? tag(replyTo)+" " : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const content = draft.trim();
  const valid = content.length > 0 && content.length <= 2000 && mentionCount(content) <= 5;
  const label = parent ? "Viết phản hồi…" : "Chia sẻ cảm nhận về bài hát…";

  async function submit(event) {
    event.preventDefault();
    if (busy || !valid) return;
    setBusy(true);
    setError("");
    try {
      await songApi.postComment(songId, parent, content);
      setDraft("");
      onPosted();
    } catch (err) {
      setError(getErrorMessage(err, "Không thể gửi bình luận."));
    } finally {
      setBusy(false);
    }
  }

  return <form hidden={hidden} onSubmit={submit}>
    <MentionInput songId={songId} label={label} value={draft} setValue={setDraft} disabled={busy || hidden}/>
    <div className="comments-actions">
      <button disabled={busy || !valid}>{busy ? "Đang gửi…" : parent ? "Gửi phản hồi" : "Gửi bình luận"}</button>
    </div>
    {error && <p role="alert">{error}</p>}
  </form>;
}

function CommentText({ item }) {
  const { currentUser } = useAuth();
  const self = currentUser?._id ?? currentUser?.id;
  const parts = [];
  let cursor = 0;
  for (const { user, username, start, end } of resolvedTags(item.content,item.mentions)) {
    parts.push(item.content.slice(cursor,start));
    parts.push(<Link className="comment-mention" key={start} to={self === user ? "/profile" : "/profile/" + encodeURIComponent(user)}><strong>@{username}</strong></Link>);
    cursor = end;
  }
  return <p className="comments-text">{parts}{item.content.slice(cursor)}</p>;
}

function Comment({ item, icons, songId, onAdded, nested, refresh }) {
  const [action, setAction] = useState("");
  const [text, setText] = useState("");
  const [reported, setReported] = useState(false);
  const { currentUser } = useAuth();
  const [reaction, setReaction] = useState(item);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [replyOpen, setReplyOpen] = useState(false);
  const [picker, setPicker] = useState(null);
  const pickerRef = useRef(null);
  const pickerTimer = useRef(null);
  const [count, setCount] = useState(item.replyCount);
  const avatar = getMediaUrl(item.author?.avatar);
  const authorId = item.author?._id;
  const own = authorId && authorId === (currentUser?._id ?? currentUser?.id);
  const identity = <>
    {avatar ? <img src={avatar} alt="" loading="lazy" /> :
      <span className="comments-initial" aria-hidden="true">{item.author?.username?.charAt(0).toUpperCase() || "?"}</span>}
    <strong>{item.author?.username || "Tài khoản đã xóa"}<OnlineDot user={item.author} /></strong>
  </>;

  const admin = currentUser?.role === "admin";
  useEffect(() => {
    if (!picker) return undefined;
    const dismiss = event => {
      if (event.type === "keydown" && event.key !== "Escape") return;
      if (event.type === "pointerdown" && (pickerRef.current?.contains(event.target) || event.target.closest?.(`[data-reaction-trigger="${item._id}"]`))) return;
      setPicker(null);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", dismiss);
    return () => { document.removeEventListener("pointerdown", dismiss); document.removeEventListener("keydown", dismiss); };
  }, [picker, item._id]);
  function showPicker(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    const width = Math.min(244, window.innerWidth - 24);
    setPicker({ left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)), top: Math.max(12, rect.top - 54), width });
  }
  function hidePickerSoon() { pickerTimer.current = window.setTimeout(() => setPicker(null), 180); }
  function openAction(name) {
    setText(name === "edit" ? item.content : "");
    setError("");
    setAction(name);
  }

  async function manage(type) {
    if (busy || (type === "edit" && (!text.trim() || text.length > 2000 || mentionCount(text)>5))) return;
    setBusy(true);
    setError("");
    try {
      if (type === "report") {
        await commentApi.report(songId, item._id, text.trim());
        setReported(true);
      } else {
        if (type === "pin") await commentApi.pin(songId, item._id, !item.pinned);
        if (type === "edit") await commentApi.edit(songId, item._id, text.trim());
        if (type === "delete") {
          await commentApi.remove(songId, item._id);
          onAdded(-1 - count);
        }
        refresh(type === "delete");
      }
      setAction("");
    } catch (err) {
      setError(getErrorMessage(err, "Không thể cập nhật bình luận."));
    } finally {
      setBusy(false);
    }
  }

  async function react(icon) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      setReaction(await songApi.reactToComment(songId, item._id, reaction.myReaction === icon ? null : icon));
    } catch (err) {
      setError(getErrorMessage(err, "Không thể cập nhật cảm xúc."));
    } finally {
      setBusy(false);
    }
  }

  return <article id={"comment-"+item._id} className="sound-comment-item">
    <header className="sound-comment-item__header">
      <div className="sound-comment-item__identity">
        {authorId ? <Link className="comments-author" to={own ? "/profile" : "/profile/" + encodeURIComponent(authorId)}>{identity}</Link> : identity}
        {item.pinned && <small className="sound-comment-item__badge">Đã ghim</small>}
        {item.editedAt && <small className="sound-comment-item__badge">Đã sửa</small>}
      </div>
      <div className="sound-comment-item__head-meta">
      <time dateTime={item.createdAt}>{dates.format(new Date(item.createdAt))}</time>
      {(own || admin || currentUser && !own) && <details className="sound-comment-menu"><summary aria-label="Thao tác bình luận"><Ellipsis size={18}/></summary><div>
        {own && <button type="button" onClick={() => openAction("edit")}>Chỉnh sửa</button>}
        {(own || admin) && <button type="button" onClick={() => openAction("delete")}>Xóa bình luận</button>}
        {admin && !nested && <button type="button" onClick={() => void manage("pin")}>{item.pinned ? "Bỏ ghim" : "Ghim bình luận"}</button>}
        {currentUser && !own && <button type="button" disabled={reported} onClick={() => openAction("report")}>{reported ? "Đã báo cáo" : "Báo cáo"}</button>}
      </div></details>}
      </div>
    </header>
    <CommentText item={item}/>
    <div className="comments-actions sound-comment-item__footer">
      <div className="sound-comment-item__reactions">
        {icons.filter(icon => (reaction.reactions[icon] || 0) > 0).map(icon => <button className="sound-comment-item__reaction" key={icon} type="button" disabled={busy || !currentUser} aria-pressed={reaction.myReaction === icon} onClick={() => react(icon)}>{icon} {reaction.reactions[icon]}</button>)}
        {currentUser && <button className="sound-comment-item__add-reaction" data-reaction-trigger={item._id} type="button" aria-label="Thêm cảm xúc" onPointerEnter={showPicker} onPointerLeave={hidePickerSoon} onClick={showPicker}><SmilePlus size={17}/></button>}
      </div>
      {!nested && currentUser && <button className="sound-comment-item__reply" type="button" aria-expanded={replyOpen} onClick={() => { setReplyOpen(value => !value); setExpanded(true); }}><MessageCircle size={15}/>{replyOpen ? "Đóng trả lời" : count ? `Trả lời · ${count}` : "Trả lời"}</button>}
      {!nested && !currentUser && count > 0 && <button className="sound-comment-item__reply" type="button" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}><MessageCircle size={15}/>{count} trả lời</button>}
    </div>
    {picker && createPortal(<div ref={pickerRef} className="sound-reaction-popover" style={{ left:picker.left, top:picker.top, width:picker.width }} onPointerEnter={() => clearTimeout(pickerTimer.current)} onPointerLeave={hidePickerSoon} role="group" aria-label="Chọn reaction">
      {icons.map(icon => <button key={icon} type="button" aria-label={`Reaction ${icon}`} onClick={() => { setPicker(null); void react(icon); }}>{icon}</button>)}
    </div>, document.body)}
    {error && <p role="alert">{error}</p>}
    {action && <form onSubmit={event => { event.preventDefault(); void manage(action); }}>
      {action === "delete" ? <p>{nested ? "Xóa phản hồi này?" : "Xóa bình luận và mọi phản hồi?"}</p> :
        action === "edit" ? <MentionInput songId={songId} label="Sửa bình luận" value={text} setValue={setText} disabled={busy}/> :
        <textarea rows={2} aria-label="Lý do báo cáo" placeholder="Lý do báo cáo" value={text}
          maxLength={500} onChange={event => setText(event.target.value)} />}
      <div className="comments-actions">
        <button type="button" disabled={busy} onClick={() => setAction("")}>Hủy</button>
        <button disabled={busy || (action === "edit" && (text.length>2000 || mentionCount(text)>5)) || (action !== "delete" && !text.trim())}>
          {action === "delete" ? "Xác nhận xóa" : action === "edit" ? "Lưu" : "Gửi báo cáo"}
        </button>
      </div>
    </form>}
    {expanded && <Thread songId={songId} parent={item._id} replyCount={count} showComposer={replyOpen} replyTo={!own && authorId ? item.author.username : null}
      onAdded={(delta = 1) => { setCount(n => n + delta); onAdded(delta); }} />}
  </article>;
}

function CommentPage({ songId, parent, page, onPage, onAdded, sort }) {
  const request = useCallback(signal => songApi.getComments(songId, parent, page, limit, signal, sort),
    [songId, parent, page, sort]);
  const location = useLocation();
  const target = new URLSearchParams(location.search).get("commentId");
  const { status, response, message, retry } = useSongRequest(request, !parent && target ? location.key : undefined);
  if (status === "loading") return <div className="inside-skeleton" role="status" aria-label="Đang tải bình luận" />;
  if (status !== "ready") return <p role="alert">{message} <button onClick={retry}>Thử lại</button></p>;
  const pages = Math.ceil(response.pagination.total / limit);
  return <>
    {!parent && !pages && <p>Chưa có bình luận nào.</p>}
    {response.data.map(item => <Comment key={item._id} item={item} icons={response.icons}
      songId={songId} nested={Boolean(parent)} onAdded={onAdded}
      refresh={deleted => deleted && page > 1 && response.data.length === 1 ? onPage(page - 1) : retry()} />)}
    {pages > 1 && <div className="comments-actions">
      <button disabled={page <= 1} onClick={() => onPage(page - 1)}>Trang trước</button>
      <span>{page} / {pages}</span>
      <button disabled={page >= pages} onClick={() => onPage(page + 1)}>Trang sau</button>
    </div>}
  </>;
}

function Thread({ songId, parent = undefined, onAdded, replyCount = 0, showComposer = false, replyTo }) {
  const { currentUser } = useAuth();
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState("newest");
  const [revision, setRevision] = useState(0);
  function posted() {
    onAdded();
    setPage(parent ? Math.ceil((replyCount + 1) / limit) : 1);
    setRevision(n => n + 1);
  }
  const composer = currentUser && <Composer hidden={!!parent && !showComposer} replyTo={replyTo} songId={songId} parent={parent} onPosted={posted} />;
  return <div className={parent ? "comments-replies" : undefined}>
    {!parent && (composer || <p><Link to="/login">Đăng nhập</Link> để bình luận và thả cảm xúc.</p>)}
    {!parent && <div className="comments-actions">
      {["newest", "popular"].map(value => <button key={value} aria-pressed={value === sort}
        onClick={() => { setPage(1); setSort(value); }}>{value === "popular" ? "Nổi bật" : "Mới nhất"}</button>)}
    </div>}
    <CommentPage sort={sort} key={page + "-" + revision} songId={songId} parent={parent}
      page={page} onPage={setPage} onAdded={onAdded} />
    {parent && composer}
  </div>;
}

export default function SongComments({ song }) {
  const { hash, search, key } = useLocation();
  useEffect(() => {
    if (hash !== "#song-comments") return;
    const section = document.getElementById("song-comments");
    const target = new URLSearchParams(search).get("commentId");
    let marked, timer, observer;
    const find = () => {
      const row = document.getElementById("comment-" + target);
      if (!row || !section.contains(row)) return false;
      marked = row;
      marked.scrollIntoView({ block:"center" });
      marked.dataset.mentioned = "true";
      clearTimeout(timer);
      observer?.disconnect();
      timer = setTimeout(() => { delete marked.dataset.mentioned; },2500);
      return true;
    };
    const frame = requestAnimationFrame(() => {
      if (target && find()) return;
      section.scrollIntoView();
      if (!target) return;
      observer = new MutationObserver(find);
      observer.observe(section,{ childList:true, subtree:true });
      timer = setTimeout(() => {
        observer.disconnect();
        if (!section.querySelector(".inside-skeleton")) toast.info("Chưa tìm thấy bình luận trên trang này. Có thể đó là phản hồi hoặc bình luận đã bị xóa.");
      },3500);
    });
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      clearTimeout(timer);
      if (marked) delete marked.dataset.mentioned;
    };
  }, [hash, search, key, song._id]);
  const { currentUser } = useAuth();
  const [count, setCount] = useState(song.commentCount);
  return <section id="song-comments" className="inside-card song-comments" aria-labelledby="comments-heading" style={{ "--comment-art": `url(${getMediaUrl(song.coverImage)})` }}>
    <header className="song-detail__section-heading">
      <div className="song-comments__heading-copy">
        <p className="comments-eyebrow">SOUND CONVERSATIONS</p>
        <div className="song-comments__title-row"><h2 id="comments-heading">Cảm nhận giai điệu</h2>{Number.isFinite(count) && <span className="song-comments__count">{count}</span>}</div>
        <p className="comments-subtitle">Mỗi bài hát, một cảm xúc. Chia sẻ câu chuyện của bạn.</p>
      </div>
    </header>
    <Thread key={currentUser?._id ?? currentUser?.id ?? "guest"} songId={song._id}
      onAdded={(delta = 1) => setCount(n => Math.max(0, n + delta))} />
  </section>;
}
