import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Disc3, Headphones, LayoutGrid, List, Pause, Play, Search } from "lucide-react";
import FavoriteSongButton from "../../components/FavoriteSongButton";
import SongAlbum from "../../components/SongAlbum";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import songApi from "../../services/songApi";
import ArtistAvatar from "../../components/ArtistAvatar";
import useSongRequest from "./useSongRequest";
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

function Tracks({ list, grid, artist }) {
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
          onClick={() => playing ? player.toggle() : player.playCollection(list, song._id, { type: "ARTIST", id: artist._id, name: artist.name })}>
          {playing ? <span className="as-meter"><i/><i/><i/><i/></span> : <span>{String(index+1).padStart(2,"0")}</span>}
          <Icon fill="currentColor" size={17}/>
        </button>
        <Artwork cover={song.coverImage} />
        <div className="as-title">
          <Link to={"/songs/" + encodeURIComponent(song._id)}>{song.title.normalize("NFC")}</Link>
          <span>{song.artistDetails?.name ?? song.artist ?? artist.name}</span>
        </div>
        <div className="as-album">{song.albumDetails || song.albumId ? <SongAlbum song={song} /> : "—"}</div>
        <span className="as-count"><Headphones size={14} aria-label="Lượt nghe" />{Number.isFinite(listens) ? number.format(listens) : "—"}</span>
        <time>{song.duration || "—"}</time>
        <FavoriteSongButton song={song} />
      </li>;
    })}
  </ol>;
}

export function ArtistTracks({ songs, artist, popular = [] }) {
  const [all, setAll] = useState(false);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("plays");
  const [grid, setGrid] = useState(false);
  const ranked = useMemo(() => {
    const byId = new Map(songs.map(song => [song._id, song]));
    const top = popular.map(song => byId.get(song._id)).filter(Boolean);
    const remaining = songs.filter(s => !top.includes(s));
    remaining.sort((a,b)=>(b.totalListens ?? 0)-(a.totalListens ?? 0));
    return [...top,...remaining].slice(0,5);
  }, [songs, popular]);
  const partial = ranked.length < songs.length;
  const browse = all || !partial;
  const list = useMemo(() => {
    if (!browse) return ranked;
    const matches = songs.filter(s => normalize(s.title).includes(normalize(query.trim())));
    return matches.sort((a, b) => {
      if (sort === "name") return a.title.localeCompare(b.title, "vi");
      if (sort === "date") return (Date.parse(b.releaseDate) || 0) - (Date.parse(a.releaseDate) || 0);
      return (b.totalListens ?? 0) - (a.totalListens ?? 0);
    });
  }, [browse, ranked, songs, query, sort]);
  return <section id="tracks" tabIndex={-1} className="as-section">
    <div className="as-heading">
      <h2>{ranked.length > 0 && !all ? "Bài hát nổi bật" : "Bài hát"}</h2>
      {partial && <button onClick={() => setAll(!all)}>{all ? "Xem nổi bật" : `Xem thêm · Tất cả (${songs.length})`}</button>}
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
    {list.length ? <Tracks artist={artist} key={String(grid && browse)} list={list} grid={grid && browse} /> :
      <p role="status">{songs.length ? "Không tìm thấy bài hát phù hợp." : "Nghệ sĩ chưa có bài hát trong thư viện."}</p>}
  </section>;
}

export function Discography({ albums, artist }) {
  const player = useMusicPlayer();
  return <section id="records" tabIndex={-1} className="as-section">
    <div className="as-heading"><h2>Album</h2><span>{albums.length} album</span></div>
    <div className="as-shelf" data-single={albums.length===1}>
      {albums.map(album => {
        const tracks = album.tracks;
        const active = tracks.some(song => song._id === player.song?._id);
        const playing = active && player.playing;
        const Icon = playing ? Pause : Play;
        return <article key={album._id}>
          <Link to={"/albums/" + encodeURIComponent(album._id)} state={{preview:{_id:album._id,name:album.name,coverImage:album.coverImage}}}>
            <div className="as-sleeve"><i/><Artwork cover={album.coverImage}/></div>
            <div><strong>{album.name}</strong>
              <span>{tracks.length} bài hát của {artist.name}</span>
            </div>
          </Link>
          {tracks.some(s=>s.audioFile) && <button aria-label={(playing?"Tạm dừng ":"Phát nhạc của "+artist.name+" trong ")+album.name}
            onClick={()=>active ? player.toggle() : player.playCollection(tracks, undefined, { type: "ALBUM", id: album._id, name: album.name }, false)}>
            <Icon size={17} fill="currentColor"/>
          </button>}
        </article>;
      })}
    </div>
  </section>;
}

export function RelatedArtists({ artist, genres }) {
  const request = useCallback(async signal => {
    await Promise.resolve();
    signal.throwIfAborted();
    const candidates = new Map();
    const results = await Promise.allSettled(genres.slice(0,2).map(genre =>
      songApi.getSongsByGenre(genre,{page:1,limit:24},{signal})));
    for (const result of results) {
      if (result.status !== "fulfilled") continue;
      for (const song of result.value.data) {
        const other = song.artistDetails;
        if (!other?._id || !other.name || other._id === artist._id || !song.genre) continue;
        if (!genres.some(g=>normalize(g)===normalize(song.genre.trim()))) continue;
        candidates.set(other._id,{...other,genre:song.genre});
        if (candidates.size===6) break;
      }
      if (candidates.size===6) break;
    }
    return {data:[...candidates.values()]};
  },[artist._id,genres]);
  const { response } = useSongRequest(request);
  if (!response?.data.length) return null;
  return <section className="as-related">
    <h2>Khám phá nghệ sĩ tương tự</h2>
    <div>{response.data.map(other=><Link key={other._id} to={"/artists/"+encodeURIComponent(other._id)}>
      <ArtistAvatar name={other.name} avatar={other.avatar} loading="lazy"/>
      <div><strong>{other.name}</strong><span>{other.genre}</span></div>
    </Link>)}</div>
  </section>;
}
