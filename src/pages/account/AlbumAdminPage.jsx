import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AudioLines, Disc3, Ellipsis, ExternalLink, Grid2X2, List, Music2, Pause, Pencil, Play, Plus, Search, Trash2 } from "lucide-react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { toast } from "sonner";
import useAuth from "../../contexts/useAuth";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import AlbumCover from "../../components/AlbumCover";
import SongArtist from "../../components/SongArtist";
import { playbackApi } from "../../services/playbackApi";
import albumApi from "../../services/albumApi";
import songApi from "../../services/songApi";
import { getMediaUrl } from "../../utils/mediaUrl";
import { getErrorMessage } from "../../utils/errorHandler";
import useSongRequest from "../songs/useSongRequest";
import { ArtistEditor, ArtistPortrait, DialogHeader, StudioModal } from "./ArtistStudioDialogs";
import "./artist-studio.css";
import "./album-studio.css";

gsap.registerPlugin(Flip);
const format = new Intl.NumberFormat("vi-VN");
const compare = new Intl.Collator("vi", { sensitivity: "base", numeric: true });
const normalize = value => value.toLocaleLowerCase("vi").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
const storageKey = "letshear.album-studio.view";
const motion = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;

async function loadAlbumTracks(signal) {
  const groups = new Map();
  for (let page = 1; ; page += 1) {
    const { data, pagination } = await songApi.getAllSongs({ page, limit: 100 }, { signal });
    for (const track of data) {
      const id = track.albumDetails?._id ?? track.albumId;
      if (!id) continue;
      if (!groups.has(id)) groups.set(id, new Map());
      groups.get(id).set(track._id, track);
    }
    if (page >= (pagination?.pages ?? 1)) break;
  }
  return { data: groups };
}

function durationSeconds(track) {
  if (Number.isFinite(track.durationSeconds) && track.durationSeconds > 0) return track.durationSeconds;
  if (!/^\d+(?::[0-5]\d){1,2}$/.test(track.duration ?? "")) return null;
  return track.duration.split(":").reduce((seconds, segment) => seconds * 60 + Number(segment), 0);
}

function albumStats(tracks) {
  tracks.sort((a,b) => (a.discNumber ?? 0)-(b.discNumber ?? 0) || (a.trackNumber ?? 0)-(b.trackNumber ?? 0) || a._id.localeCompare(b._id));
  const lengths = tracks.map(durationSeconds);
  return {
    tracks,
    seconds: lengths.every(value => value !== null) ? lengths.reduce((sum, value) => sum + value, 0) : null,
    listens: tracks.every(track => Number.isFinite(track.totalListens)) ? tracks.reduce((sum, track) => sum + track.totalListens, 0) : null,
  };
}

function time(value) {
  const seconds = Math.floor(value);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return hours ? `${hours} giờ ${minutes} phút` : `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

function VinylArtwork({ album, playing = false, extended = false, coverOnly = false, source, onLoad, artworkRef }) {
  return <span className={`album-vinyl${extended ? " is-extended" : ""}${coverOnly ? " is-cover-only" : ""}`} data-playing={playing}>
    <span className="album-vinyl-disc" aria-hidden="true"><i /></span>
    <ArtistPortrait ref={artworkRef} artist={album} source={source ?? (source === null ? null : getMediaUrl(album?.coverImage))} onLoad={onLoad} />
  </span>;
}

function AlbumPreview({ name, source, onLoad }) {
  const [coverOnly, setCoverOnly] = useState(false);
  return <section className="artist-profile-tone artist-preview album-preview" aria-label="Xem trước album">
    <div className="artist-preview-tools"><span>Xem trước album</span><button type="button" aria-pressed={coverOnly} onClick={() => setCoverOnly(!coverOnly)}>Chỉ ảnh bìa</button></div>
    <VinylArtwork album={{ name }} source={source} onLoad={onLoad} coverOnly={coverOnly} extended />
    <strong>{name.trim() || "Tên album"}</strong>
  </section>;
}

function AlbumIndicators({ albums, stats }) {
  const root = useRef(null);
  const values = stats && [...stats.values()];
  const tracks = values?.reduce((sum, item) => sum + item.tracks.length, 0);
  const empty = values?.filter(item => !item.tracks.length).length;
  const listens = tracks > 0 && values.every(item => item.listens !== null) ? values.reduce((sum, item) => sum + item.listens, 0) : null;
  const items = [["Tổng album", albums.length], ["Bài hát thuộc album", tracks], ["Album chưa có bài hát", empty], ["Lượt nghe album", listens]];
  useLayoutEffect(() => {
    if (!motion()) return;
    const context = gsap.context(() => {
      gsap.from(".artist-stat", { opacity: 0, y: 8, stagger: .055, duration: .36, clearProps: "opacity,transform" });
      root.current.querySelectorAll("[data-value]").forEach(node => {
        const count = { value: 0 };
        gsap.to(count, { value: Number(node.dataset.value), duration: .58, onUpdate: () => {
          node.textContent = format.format(Math.round(count.value));
        } });
      });
    }, root);
    return () => context.revert();
  }, [albums.length, tracks, empty, listens]);
  return <div ref={root} className="artist-stats album-indicators">{items.filter(([, value]) => Number.isFinite(value)).map(([label, value]) =>
    <div key={label} className="artist-stat"><Disc3 size={19} aria-hidden="true" /><span>{label}</span><strong data-value={value} aria-label={format.format(value)}>{format.format(value)}</strong></div>)}</div>;
}

function AlbumActions({ album, open }) {
  return <div className="artist-record-actions">
    <button type="button" aria-label={`Sửa ${album.name}`} onClick={event => open("edit", album, event.currentTarget)}><Pencil size={16} /></button>
    <details onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false; }}
      onKeyDown={event => {
        if (event.key !== "Escape") return;
        event.currentTarget.open = false;
        event.currentTarget.querySelector("summary").focus();
      }}>
      <summary aria-label={`Thao tác với ${album.name}`}><Ellipsis size={19} /></summary>
      <div><Link to={`/albums/${encodeURIComponent(album._id)}`}><ExternalLink size={15} /> Mở trang album</Link>
        <button type="button" onClick={event => {
          const menu = event.currentTarget.closest("details");
          menu.open = false;
          open("delete", album, menu.querySelector("summary"));
        }}><Trash2 size={15} /> Xóa album</button></div>
    </details>
  </div>;
}

function AlbumRecord({ album, info, playing, highlight, open }) {
  const artwork = useRef(null);
  return <li className={`album-record artist-profile-tone${highlight ? " artist-highlight" : ""}`} data-flip-id={album._id} data-playing={playing}>
    <button type="button" className="album-record-open" onClick={event => open("detail", album, event.currentTarget, artwork.current)}>
      <VinylArtwork album={album} playing={playing} artworkRef={artwork} />
      <span className="album-record-title"><strong>{album.name}</strong>{playing && <small><AudioLines size={15} /> Đang phát</small>}</span>
      {info && <span className="album-record-metadata"><span>{info.tracks.length} bài hát</span>
        {info.tracks.length > 0 && info.seconds !== null && <span>{time(info.seconds)}</span>}
        {info.tracks.length > 0 && info.listens !== null && <span>{format.format(info.listens)} lượt nghe</span>}</span>}
    </button>
    <AlbumActions album={album} open={open} />
  </li>;
}

function TrackOrder({ album, tracks, reload }) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!tracks.length || tracks.length > 500) return null;
  if (!editing) return <button className="artist-secondary" onClick={() => setEditing(true)}>Đánh số đĩa và bài</button>;
  async function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const order = tracks.map(({_id}) => ({
      songId: _id, discNumber: Number(fields.get("disc-"+_id)), trackNumber: Number(fields.get("track-"+_id))
    }));
    if (new Set(order.map(t => t.discNumber+"-"+t.trackNumber)).size !== tracks.length) {
      toast.error("Số bài trong cùng đĩa không được trùng.");
      return;
    }
    setBusy(true);
    try {
      await playbackApi.order(album._id, order);
      toast.success("Đã lưu thứ tự album");
    } catch (error) { toast.error(getErrorMessage(error,"Không thể lưu thứ tự album.")); }
    finally { setBusy(false); setEditing(false); reload(); }
  }
  return <form className="album-order" onSubmit={submit}>
    <div><b>Bài hát</b><b>Đĩa</b><b>Số bài</b></div>
    {tracks.map((t,i) => <div key={t._id}>
      <span>{t.title}</span>
      <input type="number" min="1" max={Number.MAX_SAFE_INTEGER} required aria-label={"Đĩa "+t.title} name={"disc-"+t._id} defaultValue={t.discNumber ?? 1}/>
      <input type="number" min="1" max={Number.MAX_SAFE_INTEGER} required aria-label={"Số bài "+t.title} name={"track-"+t._id} defaultValue={t.trackNumber ?? i+1}/>
    </div>)}
    <button disabled={busy} className="artist-primary">Lưu thứ tự</button>
    <button type="button" disabled={busy} className="artist-secondary" onClick={() => setEditing(false)}>Hủy</button>
  </form>;
}

function AlbumDetails({ album, info, shared, onSwitch, finish, relations }) {
  const art = useRef(null);
  const tracklist = useRef(null);
  const player = useMusicPlayer();
  const playing = player.playing && (player.song?.albumDetails?._id ?? player.song?.albumId) === album._id;
  useEffect(() => {
    if (!motion()) return;
    const image = shared && Flip.from(shared, { targets: art.current, scale: true, duration: .44, ease: "power3.out" });
    const rows = tracklist.current?.querySelectorAll("li");
    const reveal = rows?.length && gsap.from(rows, { opacity: .35, y: 8, stagger: { amount: .28 }, duration: .32, clearProps: "opacity,transform" });
    return () => { image?.progress(1).kill(); if (reveal) reveal.progress(1).kill(); };
  }, [shared, info]);

  return <div className="artist-dialog-inner">
    <DialogHeader label="Chi tiết album" dismiss={() => finish()} />
    <div className="album-detail-stage artist-profile-tone">
      <VinylArtwork album={album} extended artworkRef={art} playing={playing} />
      <div><h3>{album.name}</h3>
        {info && <p>{info.tracks.length} bài hát{info.tracks.length && info.seconds !== null ? ` · ${time(info.seconds)}` : ""}{info.listens === null ? "" : ` · ${format.format(info.listens)} lượt nghe`}</p>}
        <Link to={`/albums/${encodeURIComponent(album._id)}`}>Mở trang album <ExternalLink size={14} /></Link>
      </div>
    </div>
    <section className="album-management-tracks" aria-label="Danh sách bài hát">
      <h3>Danh sách bài hát</h3>
      {info && <TrackOrder album={album} tracks={info.tracks} reload={relations.retry}/> }
      {!info ? <p role="status">{relations.status === "loading" ? "Đang tải bài hát…" : "Chưa tải được bài hát."} {relations.status === "error" && <button type="button" onClick={relations.retry}>Thử lại</button>}</p>
        : !info.tracks.length ? <p>Album này chưa có bài hát liên kết.</p>
          : <ol ref={tracklist}>{info.tracks.map((track, index) => {
            const active = player.playing && player.song?._id === track._id;
            return <li key={track._id}><span>{String(index + 1).padStart(2, "0")}</span><AlbumCover coverImage={track.coverImage} />
              <div><Link to={`/songs/${encodeURIComponent(track._id)}`}>{track.title}</Link><SongArtist song={track} /></div>
              <span>{track.duration || (durationSeconds(track) !== null ? time(durationSeconds(track)) : "")}</span>
              <button type="button" disabled={!track.audioFile} aria-label={`${active ? "Tạm dừng" : "Phát"} ${track.title}`}
                onClick={() => active ? player.toggle() : player.playCollection(info.tracks, track._id, { type: "ALBUM", id: album._id, name: album.name })}>{active ? <Pause size={17} /> : <Play size={17} />}</button></li>;
          })}</ol>}
    </section>
    <footer className="artist-dialog-footer">
      <button type="button" className="artist-secondary" onClick={() => finish(() => onSwitch("delete"))}><Trash2 size={17} /> Xóa album</button>
      <button type="button" className="artist-primary" onClick={() => finish(() => onSwitch("edit"))}><Pencil size={17} /> Chỉnh sửa</button>
    </footer>
  </div>;
}

function AlbumDeletion({ album, info, finish, onRemoved }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  async function remove() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await albumApi.remove(album._id);
      finish(() => onRemoved(album));
    } catch (reason) {
      setError(getErrorMessage(reason, "Không thể xóa album."));
      pending.current = false;
      setBusy(false);
    }
  }
  return <div className="artist-dialog-inner">
    <DialogHeader label="Xóa album?" dismiss={() => finish()} busy={busy} />
    <div className="artist-delete-body"><ArtistPortrait artist={album} source={getMediaUrl(album.coverImage)} />
      <div><strong>{album.name}</strong><p>Album sẽ bị gỡ khỏi thư viện. Các bài hát liên kết vẫn được giữ lại.</p>
        {info && <p>{info.tracks.length} bài hát liên kết.</p>}{error && <p className="artist-error" role="alert">{error}</p>}</div>
    </div>
    <footer className="artist-dialog-footer"><button type="button" autoFocus disabled={busy} className="artist-secondary" onClick={() => finish()}>Hủy</button>
      <button type="button" disabled={busy} className="artist-danger" onClick={() => void remove()}><Trash2 size={17} /> {busy ? "Đang xóa…" : "Xóa album"}</button></footer>
  </div>;
}

function AlbumManager() {
  const list = useSongRequest(albumApi.list);
  const relations = useSongRequest(loadAlbumTracks);
  const player = useMusicPlayer();
  const [updates, setUpdates] = useState({});
  const [dialog, setDialog] = useState(null);
  const [highlight, setHighlight] = useState(null);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("az");
  const [view, setView] = useState(() => {
    try { return localStorage.getItem(storageKey) === "list" ? "list" : "grid"; } catch { return "grid"; }
  });
  const gallery = useRef(null);
  const flip = useRef(null);
  const revealed = useRef(false);
  const albums = useMemo(() => {
    const records = new Map((list.response?.data ?? []).map(album => [album._id, album]));
    for (const [id, album] of Object.entries(updates)) {
      if (album) records.set(id, album);
      else records.delete(id);
    }
    return [...records.values()];
  }, [list.response, updates]);
  const stats = useMemo(() => relations.response && new Map(albums.map(album => [
    album._id, albumStats([...(relations.response.data.get(album._id)?.values() ?? [])]),
  ])), [albums, relations.response]);
  const hasListens = stats && [...stats.values()].some(item => item.tracks.length && item.listens !== null);
  const visible = albums.filter(album => normalize(album.name).includes(normalize(search.trim()))).sort((a, b) => {
    const byName = compare.compare(a.name, b.name);
    if (sort === "new") return (Date.parse(b.createdAt ?? "") - Date.parse(a.createdAt ?? "")) || byName;
    if (sort === "songs") return (stats.get(b._id).tracks.length - stats.get(a._id).tracks.length) || byName;
    if (sort === "listens") return ((stats.get(b._id).listens ?? -1) - (stats.get(a._id).listens ?? -1)) || byName;
    return sort === "za" ? -byName : byName;
  });
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query), 300);
    return () => clearTimeout(timer);
  }, [query]);
  useEffect(() => {
    if (!highlight) return;
    const timer = setTimeout(() => setHighlight(null), 1600);
    return () => clearTimeout(timer);
  }, [highlight]);

  const shown = visible.map(album => album._id).join(",");
  const ready = list.status === "ready";
  useLayoutEffect(() => {
    if (!ready || !gallery.current || !motion()) return;
    if (flip.current) {
      const animation = Flip.from(flip.current, { duration: .36, scale: true, absolute: true, ease: "power2.out" });
      flip.current = null;
      return () => animation.progress(1).kill();
    }
    if (revealed.current) return;
    const cards = gallery.current.querySelectorAll(".album-record");
    if (!cards.length) return;
    revealed.current = true;
    const animation = gsap.from(cards, { opacity: 0, y: 18, scale: .97, duration: .48, stagger: { amount: .37 }, ease: "power3.out", clearProps: "opacity,transform" });
    return () => animation.progress(1).kill();
  }, [ready, shown, view]);

  function capture() {
    if (motion()) flip.current = Flip.getState(gallery.current?.querySelectorAll(".album-record") ?? []);
  }
  function switchView(next) {
    if (next === view) return;
    capture();
    setView(next);
    try { localStorage.setItem(storageKey, next); } catch { /* The view remains selected for this session. */ }
  }
  function open(kind, album, trigger, artwork) {
    setDialog({ kind, album, trigger, shared: artwork && motion() ? Flip.getState(artwork) : null });
  }
  const close = () => setDialog(null);
  const playingAlbum = player.playing ? player.song?.albumDetails?._id ?? player.song?.albumId : null;

  return <main className="artist-studio album-management">
    <header className="artist-page-heading album-management-heading"><div><p>LET’S HEAR STUDIO / ALBUMS</p><h1>Quản lý album</h1>
      <span>Sắp xếp bộ sưu tập, cập nhật bìa đĩa và xem các bài hát trong từng album.</span></div>
      <button type="button" className="artist-primary" onClick={event => open("edit", null, event.currentTarget)}><Plus size={19} /> Thêm album</button></header>
    {ready && <AlbumIndicators albums={albums} stats={stats} />}
    <section aria-label="Bộ sưu tập album">
      <div className="artist-toolbar">
        <label className="artist-search"><Search size={18} aria-hidden="true" /><input type="search" aria-label="Tìm album" placeholder="Tìm theo tên album…" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <select aria-label="Sắp xếp album" value={sort} onChange={event => setSort(event.target.value)}>
          <option value="az">Tên A–Z</option><option value="za">Tên Z–A</option>
          {albums.some(album => album.createdAt) && <option value="new">Mới nhất</option>}
          {stats && <option value="songs">Nhiều bài hát nhất</option>}
          {hasListens && <option value="listens">Nhiều lượt nghe nhất</option>}
        </select>
        <div className="artist-view" role="group" aria-label="Kiểu hiển thị">
          <button type="button" aria-label="Dạng lưới" aria-pressed={view === "grid"} onClick={() => switchView("grid")}><Grid2X2 size={18} /></button>
          <button type="button" aria-label="Dạng danh sách" aria-pressed={view === "list"} onClick={() => switchView("list")}><List size={18} /></button>
        </div>
      </div>
      {ready && <p className="artist-result" role="status">{format.format(visible.length)} album</p>}
      {relations.status === "error" && <p className="artist-result">Chưa tải được dữ liệu bài hát. <button type="button" onClick={relations.retry}>Thử lại</button></p>}
      {list.status === "loading" && <><p role="status" className="artist-result">Đang tải album…</p>
        <div className={`album-records is-${view}`} aria-hidden="true">{Array.from({length: 4}, (_, index) => <div key={index} className="artist-skeleton album-skeleton"><i /><span /><span /></div>)}</div></>}
      {!ready && list.status !== "loading" && <div className="artist-empty"><p role="alert">{list.message || "Không thể tải album."}</p><button type="button" onClick={list.retry}>Thử lại</button></div>}
      {ready && visible.length > 0 && <ul className={`album-records is-${view}`} ref={gallery}>{visible.map(album =>
        <AlbumRecord key={album._id} album={album} info={stats?.get(album._id)} playing={playingAlbum === album._id} highlight={highlight === album._id} open={open} />)}</ul>}
      {ready && !visible.length && <div className="artist-empty"><Music2 size={30} aria-hidden="true" />
        <h2>{albums.length ? "Không tìm thấy album" : "Bộ sưu tập chưa có album"}</h2>
        <p>{albums.length ? `Không có kết quả cho “${search}”.` : "Tạo album đầu tiên để nhóm những bài hát trong thư viện."}</p>
        {albums.length ? <button type="button" onClick={() => { setQuery(""); setSearch(""); }}>Xóa tìm kiếm</button>
          : <button type="button" className="artist-primary" onClick={event => open("edit", null, event.currentTarget)}><Plus size={18} /> Thêm album</button>}
      </div>}
    </section>
    {dialog && (dialog.kind === "edit"
      ? <ArtistEditor key={dialog.album?._id ?? "new"} artist={dialog.album} Preview={AlbumPreview} trigger={dialog.trigger} onClose={close} onSaved={album => {
        capture(); setUpdates(previous => ({ ...previous, [album._id]: album })); setHighlight(album._id);
        toast.success(dialog.album ? "Đã cập nhật album." : "Đã thêm album.");
      }} />
      : <StudioModal key={dialog.kind} label={dialog.kind === "delete" ? "Xác nhận xóa album" : dialog.album.name}
        kind={dialog.kind} trigger={dialog.trigger} onClose={close}>{finish => dialog.kind === "delete"
          ? <AlbumDeletion album={dialog.album} info={stats?.get(dialog.album._id)} finish={finish} onRemoved={album => {
            capture(); setUpdates(previous => ({ ...previous, [album._id]: null })); close(); toast.success("Đã xóa album.");
          }} />
          : <AlbumDetails album={dialog.album} info={stats?.get(dialog.album._id)} shared={dialog.shared} finish={finish} relations={relations}
            onSwitch={kind => setDialog({ ...dialog, kind, shared: null })} />}
      </StudioModal>)}
  </main>;
}

export default function AlbumAdminPage() {
  const { currentUser, isLoading } = useAuth();
  if (isLoading) return <main className="artist-studio"><p role="status">Đang kiểm tra tài khoản…</p></main>;
  if (currentUser?.role !== "admin") return <main className="artist-studio"><p>Bạn cần quyền quản trị để xem trang này. {!currentUser && <Link to="/login">Đăng nhập</Link>}</p></main>;
  return <AlbumManager key={currentUser._id ?? currentUser.id} />;
}
