import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Disc3, Headphones, LayoutGrid, List, Pause, Play, Search } from "lucide-react";
import FavoriteSongButton from "../../components/FavoriteSongButton";
import SongAlbum from "../../components/SongAlbum";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import { getMediaUrl } from "../../utils/mediaUrl";

const number = new Intl.NumberFormat("vi-VN");
const normalize = value => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replaceAll("đ", "d");

function Artwork({ cover }) {
  const url = getMediaUrl(cover);
  return <span className="as-art">
    <Disc3 aria-hidden="true" />
    {url && <img loading="lazy" src={url} alt="" onError={e => { e.currentTarget.hidden = true; }} />}
  </span>;
}

function Tracks({ list, grid }) {
  const player = useMusicPlayer();
  return <ol className={grid ? "as-list as-grid" : "as-list"}>
    {list.map((song, index) => {
      const active = player.song?._id === song._id;
      const playing = active && player.playing;
      const Icon = playing ? Pause : Play;
      const listens = player.listenStats[song._id]?.totalListens ?? song.totalListens;
      return <li key={song._id} aria-current={active || undefined} data-playing={playing}>
        <button className="as-play" disabled={!song.audioFile}
          aria-label={(playing ? "Tạm dừng " : "Phát ") + song.title}
          onClick={() => active ? player.toggle() : player.playCollection(list, song._id)}>
          <span>{String(index + 1).padStart(2, "0")}</span><Icon fill="currentColor" size={17} />
        </button>
        <Artwork cover={song.coverImage} />
        <Link className="as-title" to={"/songs/" + encodeURIComponent(song._id)}>{song.title}</Link>
        <div className="as-album">{song.albumDetails || song.albumId ? <SongAlbum song={song} /> : "—"}</div>
        <span className="as-count"><Headphones size={14} aria-label="Lượt nghe" />{Number.isFinite(listens) ? number.format(listens) : "—"}</span>
        <time>{song.duration || "—"}</time>
        <FavoriteSongButton song={song} />
      </li>;
    })}
  </ol>;
}

export function ArtistTracks({ songs, popular = [] }) {
  const [all, setAll] = useState(false);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("plays");
  const [grid, setGrid] = useState(false);
  const ranked = useMemo(() => {
    const byId = new Map(songs.map(song => [song._id, song]));
    return popular.map(song => byId.get(song._id)).filter(Boolean);
  }, [songs, popular]);
  const partial = ranked.length > 0 && ranked.length < songs.length;
  const browse = all || !partial;
  const list = useMemo(() => {
    if (!browse) return ranked;
    const matches = songs.filter(s => normalize(s.title).includes(normalize(query.trim())));
    return matches.sort((a, b) => {
      if (sort === "name") return a.title.localeCompare(b.title, "vi");
      if (sort === "date") return (Date.parse(b.releaseDate) || 0) - (Date.parse(a.releaseDate) || 0);
      return b.totalListens - a.totalListens;
    });
  }, [browse, ranked, songs, query, sort]);
  return <section id="tracks" tabIndex={-1} className="as-section">
    <div className="as-heading">
      <h2>{ranked.length && !all ? "Bài hát nổi bật" : "Bài hát"}</h2>
      {partial && <button onClick={() => setAll(!all)}>{all ? "Xem nổi bật" : `Tất cả bài hát (${songs.length})`}</button>}
    </div>
    {browse && songs.length > 1 && <div className="as-tools">
      <label><Search size={17} /><input type="search" aria-label="Tìm bài hát" placeholder="Tìm bài hát" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <select value={sort} aria-label="Sắp xếp theo" onChange={e => setSort(e.target.value)}>
        <option value="plays">Lượt nghe</option><option value="name">Tên A–Z</option>
        {songs.some(s => s.releaseDate) && <option value="date">Mới phát hành</option>}
      </select>
      <button aria-label="Dạng danh sách" aria-pressed={!grid} onClick={() => setGrid(false)}><List size={19} /></button>
      <button aria-label="Dạng lưới" aria-pressed={grid} onClick={() => setGrid(true)}><LayoutGrid size={18} /></button>
    </div>}
    {list.length ? <Tracks key={String(grid && browse)} list={list} grid={grid && browse} /> :
      <p role="status">{songs.length ? "Không tìm thấy bài hát phù hợp." : "Nghệ sĩ chưa có bài hát trong thư viện."}</p>}
  </section>;
}

export function Discography({ albums }) {
  const drag = useRef({});
  const timer = useRef();
  const navigate = useNavigate();
  useEffect(() => () => clearTimeout(timer.current), []);
  function open(event, dest) {
    if (event.detail && drag.current.moved) { event.preventDefault(); return; }
    if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    event.preventDefault();
    event.currentTarget.classList.add("as-opening");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => navigate(dest), 190);
  }
  return <section id="records" tabIndex={-1} className="as-section">
    <h2>Album</h2>
    <div className="as-shelf" onDragStart={e => e.preventDefault()}
      onPointerDown={e => {
        drag.current = { x: e.clientX, start: e.currentTarget.scrollLeft, mouse: e.pointerType === "mouse" };
      }}
      onPointerMove={e => {
        const state = drag.current;
        if (!state.mouse || e.buttons !== 1) return;
        const dx = e.clientX - state.x;
        if (Math.abs(dx) > 6) {
          state.moved = true;
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        if (state.moved) e.currentTarget.scrollLeft = state.start - dx;
      }}>
      {albums.map(album => {
        const dest = "/albums/" + encodeURIComponent(album._id);
        const url = getMediaUrl(album.coverImage);
        return <Link key={album._id} to={dest} onClick={e => open(e, dest)}>
          <div className="as-sleeve" style={url ? { "--cover": "url(" + JSON.stringify(url) + ")" } : undefined}>
            <i /><Artwork cover={album.coverImage} />
          </div>
          <strong>{album.name}</strong>
        </Link>;
      })}
    </div>
  </section>;
}