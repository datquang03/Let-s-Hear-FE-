import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Disc3, Ellipsis, ExternalLink, LayoutGrid, List, Music2, Pencil, Plus, Search, Trash2, UserRound } from "lucide-react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { toast } from "sonner";
import useAuth from "../../contexts/useAuth";
import artistApi from "../../services/artistApi";
import songApi from "../../services/songApi";
import useSongRequest from "../songs/useSongRequest";
import { ArtistDialog, ArtistEditor, ArtistPortrait } from "./ArtistStudioDialogs";
import "./artist-studio.css";

gsap.registerPlugin(Flip);
const number = new Intl.NumberFormat("vi-VN");
const collator = new Intl.Collator("vi", { sensitivity: "base", numeric: true });
const normalize = value => value.toLocaleLowerCase("vi").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
const motionAllowed = () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const viewKey = "letshear.artist-studio.view";

async function getRelations(signal) {
  const tracks = new Map();
  const albums = new Map();
  for (let page = 1; ; page += 1) {
    const response = await songApi.getAllSongs({ page, limit: 100 }, { signal });
    for (const song of response.data) {
      if (!song.artistId) continue;
      if (!tracks.has(song.artistId)) tracks.set(song.artistId, new Map());
      tracks.get(song.artistId).set(song._id, song);
      if (song.albumDetails?._id) {
        const album = song.albumDetails;
        if (!albums.has(song.artistId)) albums.set(song.artistId, new Map());
        albums.get(song.artistId).set(album._id, album);
      }
    }
    if (page >= (response.pagination?.pages ?? 1)) break;
  }
  return { data: { tracks, albums } };
}

function ArtistStats({ artists, tracks }) {
  const root = useRef(null);
  const withSongs = tracks && artists.filter(artist => tracks.get(artist._id)?.size).length;
  const songCount = tracks && artists.reduce((total, artist) => total + (tracks.get(artist._id)?.size ?? 0), 0);
  const metrics = [["Tổng nghệ sĩ", artists.length, UserRound]];
  if (tracks) metrics.push(["Có bài hát", withSongs, Disc3], ["Chưa có bài hát", artists.length - withSongs, UserRound], ["Bài hát liên kết", songCount, Music2]);

  useLayoutEffect(() => {
    if (!motionAllowed()) return;
    const context = gsap.context(() => {
      gsap.from(".artist-stat", { y: 12, opacity: 0, stagger: .06, duration: .4, clearProps: "opacity,transform" });
      root.current.querySelectorAll("[data-count]").forEach(node => {
        const counter = { value: 0 };
        gsap.to(counter, { value: Number(node.dataset.count), duration: .62, onUpdate: () => {
          node.textContent = number.format(Math.round(counter.value));
        } });
      });
    }, root);
    return () => context.revert();
  }, [artists.length, withSongs, songCount]);

  return <div ref={root} className="artist-stats">{metrics.map(([label, value, Icon]) =>
    <div className="artist-stat" key={label}><Icon size={19} aria-hidden="true" /><span>{label}</span>
      <strong aria-label={number.format(value)} data-count={value}>{number.format(value)}</strong></div>)}</div>;
}

function ArtistCard({ artist, count, albums, listens, highlight, onOpen, onEdit, onDelete }) {
  const portrait = useRef(null);
  function spotlight(event) {
    if (event.pointerType !== "mouse" || !motionAllowed()) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    event.currentTarget.style.setProperty("--spot-x", `${x * 100}%`);
    event.currentTarget.style.setProperty("--spot-y", `${y * 100}%`);
    event.currentTarget.style.setProperty("--tilt-x", `${(0.5 - y) * 6}deg`);
    event.currentTarget.style.setProperty("--tilt-y", `${(x - 0.5) * 6}deg`);
  }

  return <li className={`artist-record${highlight ? " artist-highlight" : ""}`} data-flip-id={artist._id} onPointerMove={spotlight}>
    <button type="button" className="artist-record-open" onClick={event => onOpen(artist, event.currentTarget, portrait.current)}>
      <ArtistPortrait ref={portrait} artist={artist} />
      <span className="artist-record-copy"><strong>{artist.name}</strong>
        {count !== undefined && <small>{number.format(count)} bài hát · {number.format(albums)} album{listens !== undefined && ` · ${number.format(listens)} lượt nghe`}</small>}</span>
    </button>
    <div className="artist-record-actions">
      <button type="button" aria-label={`Sửa ${artist.name}`} onClick={event => onEdit(artist, event.currentTarget)}><Pencil size={16} /></button>
      <details onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false; }}
        onKeyDown={event => { if (event.key === "Escape" && event.currentTarget.open) {
          event.stopPropagation(); event.currentTarget.open = false; event.currentTarget.querySelector("summary").focus();
        } }}>
        <summary aria-label={`Thao tác với ${artist.name}`}><Ellipsis size={18} /></summary>
        <div><Link to={`/artists/${encodeURIComponent(artist._id)}`}><ExternalLink size={15} /> Xem hồ sơ</Link>
          <button type="button" onClick={event => {
            const menu = event.currentTarget.closest("details");
            menu.open = false;
            onDelete(artist, menu.querySelector("summary"));
          }}><Trash2 size={15} /> Xóa nghệ sĩ</button></div>
      </details>
    </div>
  </li>;
}

function ArtistManager() {
  const list = useSongRequest(artistApi.list);
  const relations = useSongRequest(getRelations);
  const [local, setLocal] = useState({});
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("az");
  const [filter, setFilter] = useState("all");
  const [view, setView] = useState(() => {
    try { return localStorage.getItem(viewKey) === "list" ? "list" : "grid"; } catch { return "grid"; }
  });
  const [dialog, setDialog] = useState(null);
  const [highlight, setHighlight] = useState(null);
  const gallery = useRef(null);
  const flipState = useRef(null);
  const firstReveal = useRef(false);
  const tracks = relations.response?.data.tracks;
  const albums = relations.response?.data.albums;
  const listenTotals = useMemo(() => {
    if (!tracks) return null;
    const totals = new Map();
    for (const [id, songs] of tracks) {
      let total = 0;
      for (const song of songs.values()) {
        if (!Number.isFinite(song.totalListens)) return null;
        total += song.totalListens;
      }
      totals.set(id, total);
    }
    return totals.size ? totals : null;
  }, [tracks]);
  const artists = useMemo(() => {
    const byId = new Map((list.response?.data ?? []).map(artist => [artist._id, artist]));
    for (const [id, artist] of Object.entries(local)) {
      if (artist) byId.set(id, artist);
      else byId.delete(id);
    }
    return [...byId.values()];
  }, [list.response, local]);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query), 300);
    return () => clearTimeout(timer);
  }, [query]);
  useEffect(() => {
    if (!highlight) return;
    const timer = setTimeout(() => setHighlight(null), 1800);
    return () => clearTimeout(timer);
  }, [highlight]);

  const visible = artists.filter(artist => normalize(artist.name).includes(normalize(search.trim())) &&
    (!tracks || filter === "all" || Boolean(tracks.get(artist._id)?.size) === (filter === "linked"))).sort((a,b) => {
    const byName = collator.compare(a.name,b.name);
    if (sort === "new") return (Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0)) || byName;
    if (sort === "listens") return ((listenTotals?.get(b._id) ?? 0) - (listenTotals?.get(a._id) ?? 0)) || byName;
    if (sort === "songs") return ((tracks?.get(b._id)?.size ?? 0) - (tracks?.get(a._id)?.size ?? 0)) || byName;
    return sort === "za" ? -byName : byName;
  });
  const ready = list.status === "ready";
  const resultKey = visible.map(artist => artist._id).join(",");
  useLayoutEffect(() => {
    if (!ready || !gallery.current || !motionAllowed()) return;
    if (flipState.current) {
      const animation = Flip.from(flipState.current, { duration: .34, ease: "power2.out", scale: true, absolute: true });
      flipState.current = null;
      return () => animation.progress(1).kill();
    }
    if (firstReveal.current) return;
    firstReveal.current = true;
    const animation = gsap.from(gallery.current.querySelectorAll(".artist-record"), {
      opacity: 0, y: 24, scale: .96, stagger: { each: .065, amount: .42 }, duration: .5, ease: "power3.out", clearProps: "opacity,transform",
    });
    return () => animation.progress(1).kill();
  }, [view, resultKey, ready]);

  function capture() {
    if (gallery.current && motionAllowed()) flipState.current = Flip.getState(gallery.current.querySelectorAll(".artist-record"));
  }
  function changeView(next) {
    if (next === view) return;
    capture();
    setView(next);
    try { localStorage.setItem(viewKey, next); } catch { /* View remains active in this session. */ }
  }
  function open(kind, artist, trigger, portrait) {
    setDialog({ kind, artist, trigger, shared: portrait && motionAllowed() ? Flip.getState(portrait) : null });
  }
  function saved(artist) {
    capture();
    setLocal(previous => ({ ...previous, [artist._id]: artist }));
    setHighlight(artist._id);
    toast.success(dialog.artist ? "Đã cập nhật nghệ sĩ." : "Đã thêm nghệ sĩ.");
  }
  function removed(artist) {
    capture();
    setLocal(previous => ({ ...previous, [artist._id]: null }));
    toast.success("Đã xóa nghệ sĩ.");
  }
  const selected = dialog?.artist;
  const relatedTracks = selected && tracks ? [...(tracks.get(selected._id)?.values() ?? [])] : null;
  const relatedAlbums = selected && albums ? [...(albums.get(selected._id)?.values() ?? [])] : null;

  return <main className="artist-studio">
    <header className="artist-page-heading"><div><p>LET’S HEAR STUDIO / ARTISTS</p><h1>Quản lý nghệ sĩ</h1>
      <span>Khám phá và quản lý những nghệ sĩ tạo nên thế giới âm thanh.</span></div>
      <button type="button" className="artist-primary" onClick={event => open("edit", null, event.currentTarget)}><Plus size={19} /> Thêm nghệ sĩ</button>
    </header>
    {ready && <ArtistStats artists={artists} tracks={tracks} />}
    <section aria-label="Danh sách nghệ sĩ">
      <div className="artist-toolbar">
        <label className="artist-search"><Search size={18} aria-hidden="true" /><input type="search" aria-label="Tìm nghệ sĩ" placeholder="Tìm theo tên nghệ sĩ…" value={query} onChange={event => setQuery(event.target.value)} /></label>
        {tracks && <select aria-label="Lọc theo bài hát" value={filter} onChange={event => setFilter(event.target.value)}>
          <option value="all">Tất cả nghệ sĩ</option><option value="linked">Có bài hát</option><option value="unlinked">Chưa có bài hát</option>
        </select>}
        <select aria-label="Sắp xếp nghệ sĩ" value={sort} onChange={event => setSort(event.target.value)}>
          <option value="az">Tên A–Z</option><option value="za">Tên Z–A</option>
          {artists.some(artist => artist.createdAt) && <option value="new">Mới nhất</option>}
          {tracks && <option value="songs">Nhiều bài hát nhất</option>}
          {listenTotals && <option value="listens">Nhiều lượt nghe nhất</option>}
        </select>
        <div className="artist-view" role="group" aria-label="Kiểu hiển thị">
          <button type="button" aria-label="Dạng lưới" aria-pressed={view === "grid"} onClick={() => changeView("grid")}><LayoutGrid size={18} /></button>
          <button type="button" aria-label="Dạng danh sách" aria-pressed={view === "list"} onClick={() => changeView("list")}><List size={18} /></button>
        </div>
      </div>
      {ready && <p className="artist-result" role="status">{number.format(visible.length)} nghệ sĩ</p>}
      {relations.status === "error" && <p className="artist-result">Chưa tải được liên kết bài hát. <button type="button" onClick={relations.retry}>Thử lại</button></p>}
      {list.status === "loading" && <><span role="status">Đang tải nghệ sĩ…</span><div className={`artist-results is-${view}`} aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => <div key={i} className="artist-skeleton"><i /><span /><span /></div>)}</div></>}
      {!ready && list.status !== "loading" && <div className="artist-empty"><p role="alert">{list.message || "Không thể tải nghệ sĩ."}</p><button type="button" onClick={list.retry}>Thử lại</button></div>}
      {ready && visible.length > 0 && <ul ref={gallery} className={`artist-results is-${view}`}>
        {visible.map(artist => <ArtistCard key={artist._id} artist={artist} count={tracks ? tracks.get(artist._id)?.size ?? 0 : undefined}
          albums={albums?.get(artist._id)?.size ?? 0} listens={listenTotals ? listenTotals.get(artist._id) ?? 0 : undefined} highlight={highlight === artist._id}
          onOpen={(record, trigger, image) => open("detail", record, trigger, image)}
          onEdit={(record, trigger) => open("edit", record, trigger)}
          onDelete={(record, trigger) => open("delete", record, trigger)} />)}
        {view === "grid" && !search && filter === "all" && <li className="artist-create"><button type="button" onClick={event => open("edit", null, event.currentTarget)}><Plus size={26} /> Thêm nghệ sĩ</button></li>}
      </ul>}
      {ready && !visible.length && <div className="artist-empty"><UserRound size={33} aria-hidden="true" />
        <h2>{artists.length ? "Không tìm thấy nghệ sĩ" : "Mỗi âm thanh đều có một người tạo nên."}</h2>
        <p>{artists.length ? (search ? `Không có kết quả cho “${search}”.` : "Không có nghệ sĩ phù hợp với bộ lọc.") : "Thêm nghệ sĩ đầu tiên để bắt đầu xây dựng thư viện âm nhạc."}</p>
        {artists.length ? <button type="button" onClick={() => { setQuery(""); setSearch(""); setFilter("all"); }}>Xóa bộ lọc</button>
          : <button type="button" className="artist-primary" onClick={event => open("edit", null, event.currentTarget)}><Plus size={18} /> Thêm nghệ sĩ</button>}
      </div>}
    </section>
    {dialog && (dialog.kind === "edit" ? <ArtistEditor key={selected?._id ?? "new"} artist={selected} trigger={dialog.trigger} onClose={() => setDialog(null)} onSaved={saved} />
      : <ArtistDialog key={dialog.kind} {...dialog} tracks={relatedTracks} albums={relatedAlbums}
        onClose={() => setDialog(null)} onDelete={removed}
        onSwitch={kind => setDialog({ kind, artist: selected, trigger: dialog.trigger })} />)}
  </main>;
}

export default function ArtistAdminPage() {
  const { currentUser, isLoading } = useAuth();
  if (isLoading) return <main className="artist-studio"><p role="status">Đang kiểm tra tài khoản…</p></main>;
  if (currentUser?.role !== "admin") return <main className="artist-studio"><p>Bạn cần quyền quản trị để xem trang này. {!currentUser && <Link to="/login">Đăng nhập</Link>}</p></main>;
  return <ArtistManager key={currentUser._id ?? currentUser.id} />;
}
