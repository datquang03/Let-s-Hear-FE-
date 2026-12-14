import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, AudioLines, ChevronDown, Pause, Play, Shuffle } from "lucide-react";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import artistApi from "../../services/artistApi";
import songApi from "../../services/songApi";
import { getMediaUrl } from "../../utils/mediaUrl";
import useSongRequest from "./useSongRequest";
import { ArtistTracks, Discography } from "./ArtistMusic";
import useSpotlightMotion from "./useSpotlightMotion";
import "./artist-spotlight.css";

const number = new Intl.NumberFormat("vi-VN");
const date = new Intl.DateTimeFormat("vi-VN", { dateStyle: "long", timeZone: "UTC" });

function tintHero(img) {
  // Keep the blurred photo as the colour source when canvas readback is unavailable.
  if (new URL(img.src).origin !== location.origin) return;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 16;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, 16, 16);
    const pixels = ctx.getImageData(0, 0, 16, 16).data;
    const buckets = new Map();
    for (let i = 0; i < pixels.length; i += 4) {
      const [r, g, b, a] = pixels.subarray(i, i + 4);
      if (a < 128) continue;
      const key = [r >> 5, g >> 5, b >> 5].join();
      const sample = buckets.get(key) ?? { color: `rgb(${r} ${g} ${b})`, weight: 0 };
      sample.weight += 32 + Math.max(r, g, b) - Math.min(r, g, b);
      buckets.set(key, sample);
    }
    const dominant = [...buckets.values()].sort((a, b) => b.weight - a.weight)[0];
    if (dominant) img.closest(".as-hero")?.style.setProperty("--tint", dominant.color);
  } catch {
    // Image readback may be blocked by browser privacy settings.
  }
}

async function catalog(id, signal) {
  const songs = [];
  let page = 1;
  while (!signal.aborted) {
    const result = await songApi.getSongsByArtist(id, { page, limit: 100 }, { signal });
    songs.push(...result.data);
    if (!result.data.length || page >= result.pagination.pages) break;
    page++;
  }
  return songs;
}

function Navigation({ tabs }) {
  const [active, setActive] = useState("overview");
  useEffect(() => {
    const sections = tabs.map(([id]) => document.getElementById(id));
    function update() {
      const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      const current = bottom && window.scrollY > 0 ? sections.at(-1) :
        sections.findLast(section => section.getBoundingClientRect().top <= 150);
      setActive(current?.id ?? "overview");
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [tabs]);
  return <nav className="as-nav" aria-label="Trang nghệ sĩ">
    {tabs.map(([id, title]) => <a key={id} href={"#" + id} aria-current={active === id ? "location" : undefined}
      onClick={event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        const section = document.getElementById(id);
        section.focus({ preventScroll: true });
        section.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      }}>{title}</a>)}
  </nav>;
}

function Portrait({ artist, lazy = false }) {
  const [failed, setFailed] = useState(false);
  const url = getMediaUrl(artist.avatar);
  return <div className="as-portrait" aria-hidden="true">
    {url && !failed ? <img src={url} alt="" loading={lazy ? "lazy" : "eager"}
      onError={() => setFailed(true)} onLoad={({ currentTarget: img }) => {
        img.style.setProperty("--native", img.naturalWidth * 1.15 + "px");
        img.parentElement.style.backgroundImage = "url(" + JSON.stringify(url) + ")";
        if (!lazy) tintHero(img);
        img.classList.add("loaded");
      }} /> : <span>{artist.name.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("")}</span>}
  </div>;
}

function Story({ artist, facts }) {
  const [open, setOpen] = useState(false);
  const bio = artist.biography || "";
  const [long, setLong] = useState(false);
  const prose = useRef(null);
  useEffect(() => {
    const node = prose.current;
    if (!node) return;
    const observer = new ResizeObserver(() => {
      const limit = parseFloat(getComputedStyle(node).lineHeight) * 5;
      setLong(node.scrollHeight > limit + 1);
      node.style.setProperty("--full", node.scrollHeight + "px");
    });
    observer.observe(node.firstElementChild);
    return () => observer.disconnect();
  }, []);
  return <section id="story" tabIndex={-1} className="as-section as-story">
    <Portrait artist={artist} lazy />
    <div>
      <small>Về nghệ sĩ</small>
      <h2>Câu chuyện phía sau <em>giai điệu.</em></h2>
      <dl>{facts.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
      {bio && <div ref={prose} className="as-prose" id="artist-story" data-open={open}>
        <div>{bio.split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}</div>
      </div>}
      {long && <button aria-expanded={open} aria-controls="artist-story" onClick={() => setOpen(!open)}>
        {open ? "Thu gọn" : "Đọc thêm"} <ChevronDown size={18} />
      </button>}
    </div>
  </section>;
}

function Controls({ songs }) {
  const player = useMusicPlayer();
  const tracks = useMemo(() => songs.filter(s => s.audioFile), [songs]);
  if (!tracks.length) return null;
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
    <button onClick={() => playing ? player.toggle() : player.playCollection(tracks, current ? player.song._id : undefined)}>
      <Icon size={18} fill="currentColor" />{playing ? "Tạm dừng" : current ? "Tiếp tục" : "Phát tất cả"}
    </button>
    {tracks.length > 1 && <button onClick={shuffle}><Shuffle size={18} /> Phát ngẫu nhiên</button>}
  </div>;
}

function Spotlight({ artist, songs }) {
  const root = useRef(null);
  const albums = [...new Map(songs.filter(s => s.albumDetails?._id).map(s => [s.albumDetails._id, s.albumDetails])).values()];
  const birth = Date.parse(artist.birthDate);
  const facts = [["Tên thật", artist.realName], ["Ngày sinh", Number.isFinite(birth) && date.format(birth)],
    ["Quốc tịch", artist.nationality], ["Quê quán", artist.hometown]].filter(([, value]) => value);
  const story = Boolean(facts.length || artist.biography);
  const hasAlbums = albums.length > 0;
  const tabs = useMemo(() => [
    ["overview", "Tổng quan"], ["tracks", "Bài hát"],
    ...(hasAlbums ? [["records", "Album"]] : []), ...(story ? [["story", "Tiểu sử"]] : []),
  ], [hasAlbums, story]);
  useSpotlightMotion(root);
  return <main ref={root} className="spotlight">
    <header className="as-hero" id="overview" tabIndex={-1}>
      <div className="as-light" />
      <div className="as-photo"><Portrait artist={artist} /></div>
      <svg aria-hidden="true" className="as-waves" viewBox="0 0 1440 320" preserveAspectRatio="none">
        {Array.from({ length: 19 }, (_, i) => <path key={i} d={`M-40 ${80+i*9} C420 ${510-i*12} 730 ${-130+i*18} 1500 ${130+i*5}`} />)}
      </svg>
      <Link to="/songs" className="as-back"><ArrowLeft size={17} /> Thư viện bài hát</Link>
      <div className="as-copy">
        <small><AudioLines size={20} /> Artist Spotlight</small>
        <h1>{artist.name.split(/\s+/).map((word, i) => <span key={i}>{word} </span>)}</h1>
        <div className="as-stats">
          <span>{number.format(songs.length)} bài hát</span>
          {hasAlbums && <span>{albums.length} album</span>}
          {!!songs.length && songs.every(s => Number.isFinite(s.totalListens)) &&
            <span>{number.format(songs.reduce((sum, s) => sum + s.totalListens, 0))} lượt nghe</span>}
        </div>
        <Controls songs={songs} />
      </div>
    </header>
    <Navigation tabs={tabs} />
    <ArtistTracks songs={songs} popular={artist.popularSongs} />
    {hasAlbums && <Discography albums={albums} />}
    {story && <Story artist={artist} facts={facts} />}
  </main>;
}

function ArtistRequest({ id }) {
  const request = useCallback(async signal => {
    const { data } = await artistApi.get(id, { signal });
    return { artist: data, songs: await catalog(id, signal) };
  }, [id]);
  const { status, response, message, retry } = useSongRequest(request);
  if (status === "ready") return <Spotlight {...response} />;
  return <main className="spotlight as-status">
    {status === "loading" ? <div role="status">Đang tải nghệ sĩ…</div> : <>
      <h1>{status === "missing" ? "Không tìm thấy nghệ sĩ" : "Không thể tải trang nghệ sĩ"}</h1>
      <p role="alert">{message}</p><button onClick={retry}>Thử lại</button>
    </>}
    <Link to="/songs">Về thư viện bài hát</Link>
  </main>;
}

export default function ArtistDetailsPage() {
  const { artistId } = useParams();
  return <ArtistRequest key={artistId} id={artistId} />;
}
