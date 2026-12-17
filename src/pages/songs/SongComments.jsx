import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import OnlineDot from "../../components/OnlineDot";
import useAuth from "../../contexts/useAuth";
import songApi, { commentApi } from "../../services/songApi";
import { getErrorMessage } from "../../utils/errorHandler";
import { getMediaUrl } from "../../utils/mediaUrl";
import useSongRequest from "./useSongRequest";
import "./song-comments.css";

const limit = 20;
const dates = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });

function Composer({ songId, parent, onPosted }) {
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const content = draft.trim();
  const valid = content.length > 0 && content.length <= 2000;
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

  return <form onSubmit={submit}>
    <textarea aria-label={label} placeholder={label} rows={2} disabled={busy}
      value={draft} onChange={event => setDraft(event.target.value)} />
    <div className="comments-actions">
      <small>{content.length}/2000</small>
      <button disabled={busy || !valid}>{busy ? "Đang gửi…" : parent ? "Gửi phản hồi" : "Gửi bình luận"}</button>
    </div>
    {error && <p role="alert">{error}</p>}
  </form>;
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
  function openAction(name) {
    setText(name === "edit" ? item.content : "");
    setError("");
    setAction(name);
  }

  async function manage(type) {
    if (busy) return;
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

  return <article>
    <header>
      {authorId ? <Link className="comments-author" to={own ? "/profile" : "/profile/" + encodeURIComponent(authorId)}>
        {identity}
      </Link> : identity}
      {item.pinned && <small>Đã ghim</small>}
      {item.editedAt && <small>Đã sửa</small>}
      <time dateTime={item.createdAt}>{dates.format(new Date(item.createdAt))}</time>
    </header>
    <p className="comments-text">{item.content}</p>
    <div className="comments-actions">
      {icons.map(icon => {
        const total = reaction.reactions[icon] || 0;
        if (!currentUser) return total ? <span key={icon}>{icon} {total}</span> : null;
        return <button key={icon} type="button" disabled={busy} aria-pressed={reaction.myReaction === icon}
          onClick={() => react(icon)}>{icon} {total > 0 && <span key={total}>{total}</span>}</button>;
      })}
      {own && <button disabled={busy} onClick={() => openAction("edit")}>Sửa</button>}
      {(own || admin) && <button disabled={busy} onClick={() => openAction("delete")}>Xóa</button>}
      {admin && !nested && <button disabled={busy} onClick={() => manage("pin")}>{item.pinned ? "Bỏ ghim" : "Ghim"}</button>}
      {currentUser && !own && <button disabled={busy || reported} onClick={() => openAction("report")}>
        {reported ? "Đã báo cáo" : "Báo cáo"}
      </button>}
      {!nested && (currentUser || count > 0) && <button type="button" aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}>
        {expanded ? "Thu gọn" : count ? `${count} phản hồi` : "Trả lời"}
      </button>}
    </div>
    {error && <p role="alert">{error}</p>}
    {action && <form onSubmit={event => { event.preventDefault(); void manage(action); }}>
      {action === "delete" ? <p>{nested ? "Xóa phản hồi này?" : "Xóa bình luận và mọi phản hồi?"}</p> :
        <textarea rows={2} aria-label={action === "edit" ? "Sửa bình luận" : "Lý do báo cáo"}
          placeholder={action === "edit" ? "Nội dung" : "Lý do báo cáo"} value={text}
          maxLength={action === "edit" ? 2000 : 500} onChange={event => setText(event.target.value)} />}
      <div className="comments-actions">
        <button type="button" disabled={busy} onClick={() => setAction("")}>Hủy</button>
        <button disabled={busy || (action !== "delete" && !text.trim())}>
          {action === "delete" ? "Xác nhận xóa" : action === "edit" ? "Lưu" : "Gửi báo cáo"}
        </button>
      </div>
    </form>}
    {expanded && <Thread songId={songId} parent={item._id} replyCount={count}
      onAdded={(delta = 1) => { setCount(n => n + delta); onAdded(delta); }} />}
  </article>;
}

function CommentPage({ songId, parent, page, onPage, onAdded, sort }) {
  const request = useCallback(signal => songApi.getComments(songId, parent, page, limit, signal, sort),
    [songId, parent, page, sort]);
  const { status, response, message, retry } = useSongRequest(request);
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

function Thread({ songId, parent = undefined, onAdded, replyCount = 0 }) {
  const { currentUser } = useAuth();
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState("newest");
  const [revision, setRevision] = useState(0);
  function posted() {
    onAdded();
    setPage(parent ? Math.ceil((replyCount + 1) / limit) : 1);
    setRevision(n => n + 1);
  }
  const composer = currentUser && <Composer songId={songId} parent={parent} onPosted={posted} />;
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
  const { hash } = useLocation();
  useEffect(() => {
    if (hash !== "#song-comments") return;
    const frame = requestAnimationFrame(() => document.getElementById("song-comments")?.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  }, [hash, song._id]);
  const { currentUser } = useAuth();
  const [count, setCount] = useState(song.commentCount);
  return <section id="song-comments" className="inside-card song-comments" aria-labelledby="comments-heading">
    <header className="song-detail__section-heading">
      <div><h2 id="comments-heading">Bình luận {Number.isFinite(count) && <span>({count})</span>}</h2></div>
    </header>
    <Thread key={currentUser?._id ?? currentUser?.id ?? "guest"} songId={song._id}
      onAdded={(delta = 1) => setCount(n => Math.max(0, n + delta))} />
  </section>;
}
