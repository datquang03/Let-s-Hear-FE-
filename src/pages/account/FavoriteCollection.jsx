import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Clock3, Ellipsis, Headphones, Heart, LayoutGrid, List, LoaderCircle, Pause, Play, Search, X } from "lucide-react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import AlbumCover from "../../components/AlbumCover";
import SongArtist from "../../components/SongArtist";
import SongAlbum from "../../components/SongAlbum";

gsap.registerPlugin(Flip);

const motion = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
const number = new Intl.NumberFormat("vi-VN");
const normalize = value => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replaceAll("đ", "d");
const artistName = song => song.artistDetails?.name || song.artist || "";
const collator = new Intl.Collator("vi", { sensitivity: "base", numeric: true });
const pageSize = 48;

function ActionSheet({ song, close, playing, toggle }) {
  const dialog = useRef(null);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  const artist = song.artistDetails?._id || song.artistId;
  const album = song.albumDetails?._id || song.albumId;
  return <dialog className="liked-sheet" ref={dialog} aria-labelledby="liked-sheet-title"
    onCancel={close} onClick={e => { if (e.target === dialog.current) close(); }}>
    <div>
      <header><AlbumCover coverImage={song.coverImage} /><h3 id="liked-sheet-title">{song.title}</h3>
        <button onClick={close} aria-label="Đóng"><X size={19} /></button>
      </header>
      {song.audioFile && <button onClick={() => { toggle(); close(); }}>{playing ? <Pause /> : <Play />}{playing ? "Tạm dừng" : "Phát bài hát"}</button>}
      <Link to={"/songs/" + encodeURIComponent(song._id)}>Chi tiết bài hát <ArrowUpRight /></Link>
      {artist && <Link to={"/artists/" + encodeURIComponent(artist)}>Trang nghệ sĩ <ArrowUpRight /></Link>}
      {album && <Link to={"/albums/" + encodeURIComponent(album)}>Xem album <ArrowUpRight /></Link>}
    </div>
  </dialog>;
}

function Track({ song, index, active, playing, plays, toggle, favorite, more }) {
  const [busy, setBusy] = useState(false);
  async function remove() {
    if (busy) return;
    setBusy(true);
    try { await favorite(song); }
    finally { setBusy(false); }
  }
  const Icon = playing ? Pause : Play;
  return <li className="liked-track" data-track={song._id} data-playing={playing} aria-current={active || undefined}>
    <button className="liked-play" disabled={!song.audioFile} aria-label={(playing ? "Tạm dừng " : "Phát ") + song.title} onClick={toggle}>
      {playing ? <span className="liked-eq" aria-hidden="true"><i /><i /><i /><i /></span> : <span>{String(index + 1).padStart(2,"0")}</span>}
      <Icon size={18} fill="currentColor" />
    </button>
    <AlbumCover coverImage={song.coverImage} />
    <div className="liked-title">
      <Link title={song.title} to={"/songs/" + encodeURIComponent(song._id)}>{song.title}</Link>
      <SongArtist song={song} className="liked-artist" />
    </div>
    <div className="liked-album"><SongAlbum song={song} /></div>
    <div className="liked-listens">{Number.isFinite(plays) && <><Headphones size={14} />{number.format(plays)}</>}</div>
    <time>{song.duration}</time>
    <button className="liked-remove" onClick={remove} disabled={busy} aria-busy={busy} aria-pressed="true" aria-label={"Bỏ thích " + song.title}>
      {busy ? <LoaderCircle className="liked-spinner" size={18} /> : <Heart size={19} fill="currentColor" />}
    </button>
    <button className="liked-more" aria-label={"Tùy chọn cho " + song.title} aria-haspopup="dialog" onClick={more}><Ellipsis size={21} /></button>
  </li>;
}

function Toolbar({ query, setQuery, sort, setSort, grid, switchView, songs }) {
  return <div className="liked-toolbar">
    <h2 id="liked-heading">Bộ sưu tập của bạn <span>{songs.length}</span></h2>
    <label><Search size={17} /><input aria-label="Tìm theo bài hát, nghệ sĩ hoặc album" type="search"
      placeholder="Tìm trong bộ sưu tập" value={query} onChange={e => setQuery(e.target.value)} /></label>
    <select aria-label="Sắp xếp bài hát" value={sort} onChange={e => setSort(e.target.value)}>
      <option value="">Mặc định</option>
      <option value="title">Tên bài A–Z</option>
      <option value="artist">Nghệ sĩ A–Z</option>
      {songs.some(song => song.seconds) && <option value="duration">Thời lượng</option>}
      {songs.some(song => Number.isFinite(song.totalListens)) && <option value="listens">Lượt nghe</option>}
    </select>
    <div className="liked-switch">
      <button aria-pressed={!grid} aria-label="Dạng danh sách" onClick={() => switchView(false)}><List size={19} /></button>
      <button aria-pressed={grid} aria-label="Dạng lưới" onClick={() => switchView(true)}><LayoutGrid size={17} /></button>
    </div>
  </div>;
}

export default function FavoriteCollection({ songs, activeId, playing, play, favorite, listens }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("");
  const [grid, setGrid] = useState(false);
  const [limit, setLimit] = useState(pageSize);
  const [selected, setSelected] = useState(null);
  const list = useRef(null);
  const before = useRef(null);
  const flip = useRef(null);
  const filtered = useMemo(() => {
    const term = normalize(query.trim());
    const matches = songs.filter(song => !term || normalize([song.title, artistName(song), song.albumDetails?.name || song.album].join(" ")).includes(term));
    if (sort === "title") matches.sort((a,b) => collator.compare(a.title,b.title));
    if (sort === "artist") matches.sort((a,b) => collator.compare(artistName(a),artistName(b)));
    if (sort === "duration") matches.sort((a,b) => (a.seconds || Infinity) - (b.seconds || Infinity));
    if (sort === "listens") {
      const count = song => listens[song._id]?.totalListens ?? song.totalListens ?? 0;
      matches.sort((a, b) => count(b) - count(a));
    }
    return matches;
  }, [songs, query, sort, listens]);

  function capture() {
    if (!motion() || !list.current) return;
    flip.current?.progress(1);
    before.current = Flip.getState(list.current.children);
  }
  useLayoutEffect(() => {
    if (!before.current) return;
    flip.current = Flip.from(before.current, { duration: .45, scale: true, ease: "power3.out", prune: true });
    before.current = null;
  }, [grid, filtered]);
  useLayoutEffect(() => () => { flip.current?.kill(); }, []);

  const detail = filtered.find(item => item._id === selected);
  return <section className="liked-collection" aria-labelledby="liked-heading">
    <Toolbar songs={songs} query={query} sort={sort} grid={grid}
      setQuery={text => { setQuery(text); setLimit(pageSize); }}
      setSort={value => { capture(); setSort(value); }}
      switchView={value => { if (value !== grid) { capture(); setGrid(value); } }} />
    {filtered.length ? <>
      {!grid && <div className="liked-columns" aria-hidden="true">
        <span>#</span><span>Bài hát / Nghệ sĩ</span><span>Album</span><span>Lượt nghe</span><Clock3 size={16} />
      </div>}
      <ol ref={list} className="liked-list" data-grid={grid}>
        {filtered.slice(0,limit).map((song,index) => <Track key={song._id} song={song} index={index}
          active={activeId === song._id} playing={playing && activeId === song._id}
          plays={listens[song._id]?.totalListens ?? song.totalListens}
          toggle={() => play(filtered,song._id)} favorite={favorite} more={() => setSelected(song._id)} />)}
      </ol>
      {filtered.length > limit && <button className="liked-expand" onClick={() => setLimit(limit + pageSize)}>Xem thêm ({filtered.length - limit})</button>}
    </> : <div className="liked-no-match" role="status">
      Không tìm thấy bài hát phù hợp.<button onClick={() => setQuery("")}>Xóa tìm kiếm</button>
    </div>}
    {detail && <ActionSheet song={detail} playing={playing && detail._id === activeId} close={() => setSelected(null)} toggle={() => play(filtered,detail._id)} />}
  </section>;
}
