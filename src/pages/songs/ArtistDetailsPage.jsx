import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ChevronDown, Pause, Play, Share2, Shuffle } from "lucide-react";
import { toast } from "sonner";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import artistApi from "../../services/artistApi";
import songApi from "../../services/songApi";
import { getMediaUrl } from "../../utils/mediaUrl";
import useSongRequest from "./useSongRequest";
import { ArtistTracks, Discography, RelatedArtists } from "./ArtistMusic";
import { useArtworkPalette } from "./albumData";
import useSpotlightMotion from "./useSpotlightMotion";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "./artist-spotlight.css";

const number = new Intl.NumberFormat("vi-VN");
const date = new Intl.DateTimeFormat("vi-VN", { dateStyle: "long", timeZone: "UTC" });
const pages = new Map();

async function catalog(id, signal) {
  const songs = [];
  for (let page = 1; !signal.aborted; page++) {
    const result = await songApi.getSongsByArtist(id, { page, limit: 100 }, { signal });
    songs.push(...result.data);
    if (!result.data.length || page >= (result.pagination?.pages ?? 1)) break;
  }
  return songs;
}

async function loadArtist(id, signal) {
  const cached = pages.get(id);
  if (cached?.until > Date.now()) return cached.value;
  // Avoid starting network work for an effect already cleaned up by Strict Mode.
  await Promise.resolve();
  signal.throwIfAborted();
  const [{ data: artist }, songs] = await Promise.all([artistApi.get(id, { signal }), catalog(id, signal)]);
  signal.throwIfAborted();
  const value = { artist, songs };
  pages.delete(id);
  pages.set(id, { value, until: Date.now() + 60000 });
  if (pages.size > 8) pages.delete(pages.keys().next().value);
  return value;
}

function Navigation({ tabs }) {
  const active = useSpotlightMotion(tabs);
  const reduced = useReducedMotion();
  return <nav className="as-nav" aria-label="Trang nghệ sĩ"><div className="as-wrap">
    {tabs.map(([id, title]) => <a key={id} href={"#" + id} aria-current={active === id ? "location" : undefined}
      onClick={event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        const section = document.getElementById(id);
        section.focus({ preventScroll: true });
        section.scrollIntoView({ behavior: reduced ? "instant" : "smooth" });
      }}>
      {title}
      {active === id && <motion.i layoutId="artist-tab" transition={{duration:reduced ? 0 : .32}}/>}
    </a>)}
  </div></nav>;
}

function Portrait({ artist, lazy = false }) {
  const [failed, setFailed] = useState(false);
  const url = getMediaUrl(artist.avatar);
  return <div className="as-portrait" aria-hidden="true">
    {url && !failed ? <img src={url} alt="" loading={lazy ? "lazy" : "eager"} fetchPriority={lazy ? "auto" : "high"}
      onError={() => setFailed(true)}/> : <span>{artist.name.trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("")}</span>}
  </div>;
}

function Facts({ items }) {
  return <dl>{items.map(([key,value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>;
}

function Story({ artist, facts }) {
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const prose = useRef(null);
  const bio = artist.biography?.trim();
  useEffect(() => {
    const node = prose.current;
    if (!node) return;
    const observer = new ResizeObserver(() => {
      const height = node.firstElementChild.scrollHeight;
      setLong(height > parseFloat(getComputedStyle(node).lineHeight) * 5 + 1);
      node.style.setProperty("--full", height + "px");
    });
    observer.observe(node.firstElementChild);
    return () => observer.disconnect();
  }, []);
  return <section id="story" tabIndex={-1} className="as-section as-story">
    <Portrait artist={artist} lazy/>
    <div className="as-editorial">
      <small>Behind the sound</small>
      <h2>Câu chuyện phía sau giai điệu.</h2>
      {bio && <div ref={prose} className="as-prose" id="artist-story" data-open={open}>
        <div>{bio.split(/\n\s*\n/).map((p,i) => <p key={i}>{p}</p>)}</div>
      </div>}
      {long && <button aria-expanded={open} aria-controls="artist-story" onClick={()=>setOpen(!open)}>
        {open ? "Thu gọn" : "Đọc thêm"} <ChevronDown size={17}/>
      </button>}
      {!!facts.length && <Facts items={facts}/>}
    </div>
  </section>;
}

async function share(name) {
  try {
    if (navigator.share) await navigator.share({title:name,url:location.href});
    else {
      await navigator.clipboard.writeText(location.href);
      toast.success("Đã sao chép liên kết nghệ sĩ");
    }
  } catch (error) {
    if (error.name !== "AbortError") toast.error("Không thể chia sẻ liên kết");
  }
}

function Controls({ songs, name }) {
  const player = useMusicPlayer();
  const tracks = useMemo(() => songs.filter(s => s.audioFile), [songs]);
  const current = tracks.some(s => s._id === player.song?._id);
  const playing = current && player.playing;
  const Icon = playing ? Pause : Play;
  function shuffle() {
    const list = [...tracks];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    player.playCollection(list);
  }
  return <div className="as-actions">
    {!!tracks.length && <button className="as-primary" onClick={() => current ? player.toggle() : player.playCollection(tracks)}>
      <Icon size={18} fill="currentColor"/>{playing ? "Tạm dừng" : current ? "Tiếp tục" : "Phát nhạc"}
    </button>}
    {tracks.length > 1 && <button onClick={shuffle} aria-label="Phát ngẫu nhiên"><Shuffle size={18}/><span>Phát ngẫu nhiên</span></button>}
    {(navigator.share || navigator.clipboard) && <button aria-label="Chia sẻ nghệ sĩ" onClick={()=>share(name)}><Share2 size={18}/></button>}
  </div>;
}

function Spotlight({ artist, songs }) {
  const url = getMediaUrl(artist.avatar);
  const palette = useArtworkPalette(url);
  const albums = useMemo(() => {
    const map = new Map();
    for (const song of songs) {
      const album = song.albumDetails;
      if (!album?._id) continue;
      if (!map.has(album._id)) map.set(album._id, { ...album, tracks: [] });
      map.get(album._id).tracks.push(song);
    }
    return [...map.values()];
  },[songs]);
  const genres = useMemo(() => [...new Set(songs.flatMap(s => s.genres?.length ? s.genres : [s.genre])
    .filter(g => typeof g === "string" && g.trim()).map(g=>g.trim()))], [songs]);
  const birth = Date.parse(artist.birthDate);
  const facts = [["Tên thật", artist.realName], ["Ngày sinh", Number.isFinite(birth) && date.format(birth)],
    ["Quốc tịch", artist.nationality], ["Quê quán", artist.hometown]].filter(([, v]) => v);
  const story = Boolean(facts.length || artist.biography?.trim());
  const tabs = useMemo(() => [
    ["overview","Tổng quan"], ["tracks","Bài hát"],
    ...(albums.length ? [["records","Album"]] : []), ...(story ? [["story","Tiểu sử"]] : []),
  ],[albums,story]);
  const listens = songs.length && songs.every(s=>Number.isFinite(s.totalListens))
    ? number.format(songs.reduce((sum,s)=>sum+s.totalListens,0)) : null;
  const stats = [["Bài hát", number.format(songs.length)], ["Album", albums.length ? number.format(albums.length) : null],
    ["Thể loại",genres.join(", ")],["Quốc tịch", artist.nationality],
    ["Lượt nghe",listens]].filter(([,v])=>v);
  const aside = songs.length >= 2 && stats.length >= 3;
  return <div style={{"--accent":palette.accent,"--ambient":palette.ambient,"--secondary":palette.secondary}}>
    <header className="as-hero" id="overview" tabIndex={-1}>
      <div className="as-backdrop">{url && <img src={url} alt="" onError={e=>e.currentTarget.hidden=true}/>}</div>
      <div className="as-wrap as-scene">
        <Link to="/songs" className="as-back"><ArrowLeft size={16}/> Thư viện bài hát</Link>
        <div className="as-copy">
          <small>Artist Universe <b/> Beyond the Sound</small>
          <h1>{artist.name.normalize("NFC")}</h1>
          <div className="as-stats">
            <span>{number.format(songs.length)} bài hát</span>
            {!!albums.length && <span>{albums.length} album</span>}
            {genres.slice(0,2).map(g=><span key={g}>{g}</span>)}
            {!aside && listens && <span>{listens} lượt nghe</span>}
          </div>
          <Controls songs={songs} name={artist.name}/>
        </div>
        <Portrait artist={artist}/>
      </div>
    </header>
    <Navigation tabs={tabs}/>
    <div className="as-wrap as-content">
      <div className="as-overview" data-aside={aside}>
        <ArtistTracks songs={songs} artist={artist} popular={artist.popularSongs}/>
        {aside && <aside><small>Thông tin nghệ sĩ</small><Facts items={stats}/></aside>}
      </div>
      {!!albums.length && <Discography albums={albums} artist={artist}/>}
      {story && <Story artist={artist} facts={facts}/>}
      <RelatedArtists artist={artist} genres={genres}/>
      <div className="as-end" aria-hidden="true"/>
    </div>
  </div>;
}

function ArtistDetailSkeleton() {
  return <div className="as-skeleton" role="status" aria-label="Đang tải trang nghệ sĩ">
    <div className="as-hero"><div className="as-wrap as-scene">
      <div className="as-copy"><i/><i/><i/><i/></div><div className="as-portrait"><i/></div>
    </div></div>
    <div className="as-nav" aria-hidden="true"><div className="as-wrap"><i/><i/><i/><i/></div></div>
    <div className="as-wrap as-content">
      <div className="as-loading-tracks"><i/><i/><i/><i/><i/></div>
      <div className="as-loading-albums"><i/><i/><i/></div>
      <i className="as-loading-bio"/>
    </div>
  </div>;
}

function ArtistRequest({ id }) {
  const request = useCallback(signal => loadArtist(id,signal), [id]);
  const { status, response, message, retry } = useSongRequest(request);
  const reduced = useReducedMotion();
  const missing = status === "missing";
  return <main className="spotlight">
    <AnimatePresence initial={false}>
      {status === "loading" ? <motion.div key="loading" className="as-loading" exit={{opacity:0}} transition={{duration:reduced?0:.4}}>
        <ArtistDetailSkeleton/>
      </motion.div> : <motion.div key="content" initial={{opacity:0}} animate={{opacity:1}} transition={{duration:reduced?0:.4}}>
        {status === "ready" ? <Spotlight {...response}/> : <div className="as-wrap as-status">
          <h1>{missing ? "Không tìm thấy nghệ sĩ" : "Không thể tải trang nghệ sĩ"}</h1>
          <p role="alert">{message}</p>
          {!missing && <button onClick={retry}>Thử lại</button>}
          <Link to="/artists">Tất cả nghệ sĩ</Link>
        </div>}
      </motion.div>}
    </AnimatePresence>
  </main>;
}

export default function ArtistDetailsPage() {
  const { artistId } = useParams();
  return <ArtistRequest key={artistId} id={artistId}/>;
}
