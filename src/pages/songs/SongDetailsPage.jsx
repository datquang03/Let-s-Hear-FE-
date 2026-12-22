import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import gsap from "gsap";
import StudioTimeline from "../../components/studio/StudioTimeline";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  AlignLeft,
  ArrowLeft,
  ArrowUpRight,
  AudioLines,
  Disc3,
  Ellipsis,
  ListMusic,
  ListPlus,
  Plus,
  UsersRound,
  Pause,
  Play,
  Repeat, Repeat1,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
} from "lucide-react";
import { AboutSong, ArtistSpotlight, Discovery } from "./SongDiscovery";
import { usePalette, useSongAtmosphere } from "./useSongAtmosphere";
import FavoriteSongButton from "../../components/FavoriteSongButton";
import { MusicVolume } from "../../components/MusicControls";
import SongAlbum from "../../components/SongAlbum";
import SongArtist from "../../components/SongArtist";

import { Radio } from "lucide-react";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import { getMediaUrl } from "../../utils/mediaUrl";
import { formatPlaybackTime } from "../../utils/formatPlaybackTime";
import useAuth from "../../contexts/useAuth";
import { toast } from "sonner";
import songApi, { playlistApi } from "../../services/songApi";
import useSongRequest, { useCollection } from "./useSongRequest";
import VinylScene from "./VinylScene";
import SongLyrics from "./SongLyrics";
import SongComments from "./SongComments";
import { getErrorMessage } from "../../utils/errorHandler";
import OnlineDot from "../../components/OnlineDot";
import { parseLyrics } from "../../utils/lyrics";
import "./song-pages.css";
import "./song-detail.css";

gsap.registerPlugin(ScrollTrigger);

const formatListens = new Intl.NumberFormat("vi-VN");
const formatDate = new Intl.DateTimeFormat("vi-VN", { dateStyle: "long", timeZone: "UTC" });

function PersonalListens({ songId, live }) {
  const request = useCallback((signal) => songApi.getSongListenStats(songId, { signal }), [songId]);
  const { response } = useSongRequest(request);
  const count = live?.userListens ?? response?.data?.userListens;
  return Number.isFinite(count)
    ? <span className="song-detail__personal-listens">Bạn đã nghe {formatListens.format(count)} lần</span>
    : null;
}

function TrackRow({ track, index, activeId, player, navigate }) {
  const cover = getMediaUrl(track.coverImage);
  const isPlaying = activeId === track.queueItemId && player.playing;

  function playTrack() {
    if (activeId === track.queueItemId) return player.toggle();
    const played = player.playFromQueue(track.queueItemId);
    if (played) navigate(`/songs/${encodeURIComponent(track._id)}`);
  }

  return (
    <article className={`song-detail__queue-row${isPlaying ? " is-playing" : ""}`}>
      <button className="song-detail__queue-index" type="button" onClick={playTrack} disabled={!track.audioFile}
        aria-label={`${isPlaying ? "Tạm dừng" : "Phát"} ${track.title}`}>
        <span>{String(index + 1).padStart(2, "0")}</span>
        <Play className="song-detail__queue-hover" size={16} fill="currentColor" aria-hidden="true" />
        {isPlaying && <span className="song-detail__queue-meter" aria-hidden="true"><i /><i /><i /></span>}
      </button>
      <div className="song-detail__queue-cover">
        <Disc3 size={20} aria-hidden="true" />
        {cover && <img src={cover} alt="" loading="lazy" onError={(event) => { event.currentTarget.hidden = true; }} />}
      </div>
      <div className="song-detail__queue-title">
        <Link to={`/songs/${encodeURIComponent(track._id)}`}>{track.title}</Link>
        <SongArtist song={track} className="song-detail__artist" />
      </div>
      <span className="song-detail__queue-duration">{track.duration || "—"}</span>
      <FavoriteSongButton song={track} />
    </article>
  );
}

function ListeningQueue({ song }) {
  const player = useMusicPlayer();
  const navigate = useNavigate();
  const queue = player.queue ?? [];
  const current = queue.findIndex(track => track.queueItemId === player.currentQueueItemId);
  const upcoming = current < 0 ? [] : queue.slice(current, current + 6);
  if (!upcoming.length) return null;

  return (
    <section id="song-studio-queue" tabIndex={-1} className="inside-card song-detail__queue" aria-labelledby="song-queue-heading">
      <header className="song-detail__section-heading">
        <div><p>THE LISTENING QUEUE</p><h2 id="song-queue-heading">Tiếp nối giai điệu</h2></div>
        <span><ListMusic size={16} aria-hidden="true" /> {upcoming.length - 1} bài tiếp theo</span>
      </header>
      <div className="song-detail__queue-list">
        {upcoming.map((track, index) => (
          <TrackRow key={track.queueItemId} track={track} index={current + index} activeId={player.currentQueueItemId} player={player} navigate={navigate} />
        ))}
      </div>
      {player.song._id !== song._id && (
        <p className="song-detail__queue-context">Hàng đợi của bài đang phát: <strong>{player.song.title}</strong></p>
      )}
    </section>
  );
}

function SongInfo({ song }) {
  const player = useMusicPlayer();
  const { currentUser } = useAuth();
  const live = player.listenStats[song._id];
  const totalListens = live?.totalListens ?? song.totalListens;
  const active = player.song?._id === song._id;
  const album = song.albumDetails?.name ?? song.album;
  const date = new Date(song.releaseDate);
  const released = song.releaseDate && Number.isFinite(date.getTime()) ? formatDate.format(date) : null;
  const values = [
    ["Người đăng", song.owner?.username && <span>{song.owner.username}<OnlineDot user={song.owner} /></span>],
    ["Album", album && <SongAlbum song={song} />],
    ["Thể loại", song.genre],
    ["Thời lượng", active && player.duration ? formatPlaybackTime(player.duration) : song.duration],
    ["Phát hành", released],
    ["Lượt nghe", Number.isFinite(totalListens) ? formatListens.format(totalListens) : null],
  ].filter(([, value]) => value);
  if (!values.length && !currentUser) return null;
  return <section className="inside-card inside-info">
    <h2>Thông tin bản thu</h2>
    <dl>{values.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {currentUser && <PersonalListens songId={song._id} live={live} />}
  </section>;
}

function Controls({ song, active, playing }) {
  const player = useMusicPlayer();
  const [shared, setShared] = useState(null);
  const audio = song.audioFile;
  const hasQueue = player.queue.some(track => track._id === player.song?._id);
  const hasLyrics = typeof song.lyrics === "string" && Boolean(song.lyrics.trim());
  async function shareSong(copyOnly = false) {
    const url = window.location.href;
    try {
      if (!copyOnly && navigator.share) await navigator.share({ title: song.title, url });
      else {
        await navigator.clipboard.writeText(url);
        setShared({ id: song._id, message: "Đã sao chép liên kết." });
      }
    } catch (error) {
      if (error.name !== "AbortError") setShared({ id: song._id, message: "Không thể chia sẻ liên kết." });
    }
  }

  function playCurrent() {
    if (!audio) return;
    if (active) player.toggle();
    else player.playSong(song);
  }
  const timeline = {
    song,
    playing: active && playing,
    getAudioElement: player.getAudioElement,
    inactive: !active,
    duration: active ? player.duration : 0,
    seek: player.seek,
  };
  return <div className="inside-controls">
    {audio && <StudioTimeline player={timeline} />}
    <div className="song-detail__control-deck">
      {audio && <div className="song-detail__transport" role="group" aria-label="Điều khiển phát nhạc">
        <button type="button" title="Phát ngẫu nhiên" onClick={player.toggleShuffle} aria-label="Phát ngẫu nhiên" aria-pressed={player.shuffle}><Shuffle size={18} /></button>
        <button type="button" title="Bài trước" onClick={() => player.skip(-1)} disabled={!active || !player.hasPrevious} aria-label="Bài trước"><SkipBack size={20} /></button>
        <button type="button" className="song-detail__transport-play" onClick={playCurrent} aria-label={playing ? "Tạm dừng" : "Phát bài hát"}>
          {playing ? <Pause size={25} fill="currentColor" /> : <Play size={25} fill="currentColor" />}
        </button>
        <button type="button" title="Bài tiếp theo" onClick={() => player.skip(1)} disabled={!active || !player.hasNext} aria-label="Bài tiếp theo"><SkipForward size={20} /></button>
        <button type="button" title={player.repeatMode === "ALL" ? "Lặp toàn bộ" : player.repeatMode === "ONE" ? "Lặp một bài" : "Tắt lặp"} onClick={player.toggleRepeat} aria-label={player.repeatMode === "ALL" ? "Lặp toàn bộ" : player.repeatMode === "ONE" ? "Lặp một bài" : "Tắt lặp"} aria-pressed={player.repeat}>{player.repeatMode === "ONE" ? <Repeat1 size={18}/> : <Repeat size={18}/>}</button>
      </div>}
      <div className="song-detail__action-row">
        <FavoriteSongButton key={song._id} song={song} />
        {audio && <button type="button" className="song-detail__icon-button" onClick={() => {
          const added = player.addToQueue(song);
          if (added === null) return;
          if (added) toast.success("Đã thêm bài hát vào hàng đợi");
          else toast.message("Bài hát đã có trong hàng đợi");
        }} aria-label="Thêm vào hàng đợi" title="Thêm vào hàng đợi"><ListPlus size={19} /></button>}
        {audio && <button className="song-detail__icon-button" title="Phát tiếp theo" aria-label="Phát tiếp theo" onClick={() => player.playNext(song) && toast.success("Sẽ phát tiếp theo")}>↳</button>}
        {audio && <button className="song-detail__icon-button" aria-label="Mở Radio bài hát" title="Radio bài hát" onClick={() => player.startRadio(song)}><Radio size={19}/></button>}
        {audio && <MusicVolume />}
        {hasLyrics && <a className="song-detail__icon-button" href="#song-lyrics" aria-label="Đến lời bài hát" title="Lời bài hát"><AlignLeft size={19} /></a>}
        {hasQueue && <a className="song-detail__icon-button" href="#song-studio-queue" aria-label="Đến hàng đợi" title="Hàng đợi"><ListMusic size={19} /></a>}
        {(typeof navigator.share === "function" || navigator.clipboard) && <details className="song-detail__more">
          <summary className="song-detail__icon-button" aria-label="Tùy chọn bài hát"><Ellipsis size={21} /></summary>
          <div>
            {typeof navigator.share === "function" && <button type="button" onClick={() => void shareSong() }><Share2 size={15} /> Chia sẻ</button>}
            {navigator.clipboard && <button type="button" onClick={() => void shareSong(true)}>Sao chép liên kết</button>}
          </div>
        </details>}
      </div>
    </div>
    {!audio && <p className="song-detail__unavailable">Bài hát chưa có tệp âm thanh.</p>}
    {active && player.error && <p role="alert" className="song-detail__unavailable">{player.error}</p>}
    {!active && player.song && <p className="song-detail__other-track">Trong trình phát <Link to={`/songs/${encodeURIComponent(player.song._id)}`}>{player.song.title}</Link></p>}
    <span role="status" className="song-detail__share-status">{shared?.id === song._id && shared.message}</span>
  </div>;
}

function Artwork({ url, previous, title, playing }) {
  function tilt(event) {
    if (event.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--x", String((event.clientX - rect.left) / rect.width - .5));
    el.style.setProperty("--y", String((event.clientY - rect.top) / rect.height - .5));
  }
  return <div className="inside-stage" onPointerMove={tilt} onPointerLeave={e => {
    e.currentTarget.style.removeProperty("--x");
    e.currentTarget.style.removeProperty("--y");
  }}>
    <VinylScene playing={playing} cover={url} mode="standard" />
    <div className="song-detail__artwork">
      <Disc3 size={68} />
      {previous && <img key={"out" + previous} className="inside-old" src={previous} alt="" />}
      {url && <img key={url} src={url} alt={"Ảnh bìa " + title} fetchPriority="high" />}
    </div>
  </div>;
}

function Hero({ song, layers, children }) {
  const player = useMusicPlayer();
  const active = Boolean(song && song._id === player.song?._id);
  const playing = active && player.playing;
  const hero = useRef(null);
  useSongAtmosphere(hero, playing, player.studioRef);
  const date = new Date(song?.releaseDate);
  const listens = player.listenStats[song?._id]?.totalListens ?? song?.totalListens;
  useLayoutEffect(() => {
    if (!song) return;
    const media = gsap.matchMedia(hero.current);
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.from(".inside-identity > *", { y: 14, opacity: .2, duration: .58, stagger: .06, ease: "power3.out", clearProps: "opacity,transform" });
      gsap.from(".inside-identity h1", { clipPath: "inset(0 0 100% 0)", duration: .7, ease: "power4.out" });
      const trigger = { trigger: hero.current, start: "top top", end: "bottom top", scrub: .55 };
      gsap.timeline({ scrollTrigger: trigger })
        .to(".inside-background", { yPercent: 8, ease: "none" }, 0)
        .to(".inside-stage", { yPercent: -5, ease: "none" }, 0)
        .to(".inside-identity", { opacity: .62, ease: "none" }, 0);
    });
    return () => media.revert();
  }, [song]);

  return <header id="song-overview" ref={hero} className="inside-hero" data-playing={playing}>
    <div className="inside-background" aria-hidden="true">
      {layers.previous && <img className="inside-old" key={"old" + layers.previous} src={layers.previous} alt="" />}
      {layers.url && <img key={layers.url} src={layers.url} alt="" />}
      {layers.url && <img className="inside-blur" src={layers.url} alt="" />}
      <div className="inside-light" />
    </div>
    <nav className="inside-breadcrumb" aria-label="Đường dẫn">
      <Link to="/songs"><ArrowLeft size={17} /> Thư viện bài hát</Link>
      <span>Inside the sound</span>
    </nav>
    <div className="inside-hero-grid">
      {layers.url || song ? <Artwork {...layers} title={song?.title || ""} playing={playing} /> :
        <div className="inside-skeleton inside-art-loading" />}
      {song ? <div className="inside-identity">
        <div className="inside-label">{song.genre}
          {active && <span><AudioLines size={16} /> {playing ? "Đang phát" : "Tạm dừng"}</span>}
          <span className="inside-spectrum" aria-hidden="true">
            {["sub", "bassBand", "lowMid", "middle", "highMid", "presence", "high"].map(band =>
              <i key={band} data-band={band} />)}
          </span>
        </div>
        <h1 data-long={song.title.length > 34}>{song.title}</h1>
        <SongArtist song={song} className="song-detail__artist" />
        <div className="inside-facts">
          <SongAlbum song={song} />
          {song.releaseDate && Number.isFinite(date.getTime()) && <span>{formatDate.format(date)}</span>}
          {(song.duration || song.durationSeconds > 0) && <span>{song.duration || formatPlaybackTime(song.durationSeconds)}</span>}
          {Number.isFinite(listens) && <span>{formatListens.format(listens)} lượt nghe</span>}
        </div>
        <Controls key={song._id} song={song} active={active} playing={playing} />
      </div> : children}
    </div>
  </header>;
}

const tabs = [["song-overview", "Tổng quan"], ["song-lyrics", "Lời bài hát"], ["song-comments", "Bình luận"], ["song-discovery", "Khám phá thêm"]];
function SectionNav() {
  const [selected, setSelected] = useState(0);
  useEffect(() => {
    const nodes = tabs.map(([id]) => document.getElementById(id));
    function update() {
      const first = nodes.findLastIndex(node => node.getBoundingClientRect().top <= 160);
      const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
      setSelected(end ? tabs.length - 1 : Math.max(0, first));
    }
    const observer = new IntersectionObserver(update, { rootMargin: "-154px 0px 0px", threshold: [0, 1] });
    nodes.forEach(node => observer.observe(node));
    window.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update);
    };
  }, []);
  return <nav className="inside-nav" aria-label="Nội dung bài hát">
    <div style={{ "--tab": selected }}>{tabs.map(([id, label], index) =>
      <a href={"#" + id} key={id} aria-current={selected === index ? "location" : undefined}>{label}</a>)}</div>
  </nav>;
}

function SongCommunity({ songId, title, viewer }) {
  const { playlistAdded } = useMusicPlayer();
  const [listeners, setListeners] = useState(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const request = useCallback(signal => open ? playlistApi.mine({ page }, signal) :
    Promise.resolve({ data: [] }), [open, page]);
  const { response, message, pending, retry } = useSongRequest(request);
  useEffect(() => {
    const controller = new AbortController();
    async function update() {
      try {
        const result = await songApi.listeners(songId, { limit: 5 }, controller.signal);
        if (!controller.signal.aborted) setListeners(result);
      } catch { if (!controller.signal.aborted) setListeners(null); }
    }
    update();
    const timer = setInterval(update, 30000);
    return () => { clearInterval(timer); controller.abort(); };
  }, [songId]);
  async function add(id) {
    setBusy(true);
    try {
      await playlistApi.toggleSong(id, songId, true);
      playlistAdded(songId);
      setOpen(false);
      toast.success("Đã lưu bài vào playlist");
    } catch (err) { toast.error(getErrorMessage(err, "Không thể thêm bài vào playlist.")); }
    finally { setBusy(false); }
  }
  return <section className="inside-card song-community">
    <header>
      <UsersRound size={22} aria-hidden="true"/>
      <div>
        <h2>Nghe cùng nhau</h2>
        {listeners && <p>{listeners.pagination.total
          ? listeners.pagination.total + " người đang nghe công khai"
          : "Chưa có ai nghe công khai"}</p>}
      </div>
    </header>
    {listeners?.data.length > 0 && <div className="community-listeners">
      {listeners.data.map(user => <Link key={user._id} to={"/profile/" + user._id}>
        <span>{user.username?.charAt(0).toUpperCase()}
          {user.avatar && <img src={getMediaUrl(user.avatar)} alt="" onError={e => { e.currentTarget.hidden = true; }}/>}
        </span>{user.username}
      </Link>)}
    </div>}
    <div className="community-actions">
      <button aria-expanded={open} onClick={() => { setPage(1); setOpen(!open); }}>
        <ListPlus size={18}/>{open ? "Đóng danh sách" : "Thêm vào playlist"}
      </button>
      <Link to="/library?tab=mine">Quản lý playlist <ArrowUpRight size={16}/></Link>
    </div>
    {open && <div className="community-picker" aria-busy={pending || busy}>
      {pending ? <p role="status">Đang tải playlist…</p> :
        message ? <p role="alert">{message} <button onClick={retry}>Thử lại</button></p> :
        response?.data.length ? <div className="community-options" key={page}>
          {response.data.map(item =>
            <button key={item._id} disabled={busy} onClick={() => add(item._id)}>
              <ListMusic size={18}/><span>{item.name}</span><Plus size={16}/>
            </button>)}
        </div> : page > 1 ? <p>Trang này không còn playlist.</p> :
        <div className="community-create">
          <p role="status">Bạn chưa có playlist. Tạo playlist mới để lưu bài hát này?</p>
          <div className="community-actions">
            <Link to="/library?tab=mine" state={{ addTrack: { songId, title, viewer } }}>
              <Plus size={17}/> Tạo playlist
            </Link>
            <button onClick={() => setOpen(false)}>Để sau</button>
          </div>
        </div>}
      {!pending && (page > 1 || response?.pagination?.pages > 1) && <footer>
        <button disabled={busy || page === 1} onClick={() => setPage(page - 1)}>Trước</button>
        {page}
        <button disabled={busy || !(page < response?.pagination?.pages)} onClick={() => setPage(page + 1)}>Sau</button>
      </footer>}
    </div>}
  </section>;
}

function Content({ song }) {
  const { currentUser } = useAuth();
  const lyrics = useMemo(() => parseLyrics(song.lyrics), [song.lyrics]);
  const artist = useCollection(songApi.getSongsByArtist, song.artistDetails?.name ?? song.artist);
  const genre = useCollection(songApi.getSongsByGenre, song.genre?.trim());
  const extra = genre.response?.data?.filter(track => track._id !== song._id).slice(5, 8);
  return <>
    <SectionNav />
    <div className="inside-bento">
      <div className="inside-main">
        <SongLyrics song={song} lyrics={lyrics} />
        <AboutSong text={song.description} />
        <SongComments song={song} />
      </div>
      <aside>
        <SongInfo song={song} />
        {currentUser && <SongCommunity key={song._id + (currentUser._id ?? currentUser.id)}
          songId={song._id} title={song.title} viewer={currentUser._id ?? currentUser.id} />}
        <ArtistSpotlight song={song} collection={artist} />
        <ListeningQueue song={song} />
        {extra?.length > 0 && <section className="inside-card inside-related">
          <h2>Cùng thể loại</h2>
          {extra.map(track => <Link key={track._id} to={"/songs/" + encodeURIComponent(track._id)}>
            {track.coverImage && <img loading="lazy" src={getMediaUrl(track.coverImage)} alt="" />}
            <span>{track.title}<small>{track.artistDetails?.name ?? track.artist}</small></span>
          </Link>)}
        </section>}
      </aside>
    </div>
    <Discovery song={song} artist={artist} genre={genre} />
  </>;
}

export default function SongDetailsPage() {
  const { songId } = useParams();
  const request = useCallback(signal => songApi.getSongById(songId, { signal }), [songId]);
  const { status, pending, response, retry, message } = useSongRequest(request);
  const song = pending ? null : response?.data;
  const loading = pending || status === "loading";
  const [failed, setFailed] = useState([]);
  const cover = [song?.coverImage, song?.albumDetails?.coverImage].map(getMediaUrl).find(url => url && !failed.includes(url)) ?? null;
  const [layers, setLayers] = useState({ url: null, previous: null });
  if (!loading && layers.url !== cover) setLayers({ url: cover, previous: layers.url });
  const palette = usePalette(layers.url);
  const page = useRef(null);
  const { song: current } = useMusicPlayer();
  useLayoutEffect(() => {
    const mini = document.querySelector(".music-mini");
    const el = page.current;
    function size() {
      el.style.setProperty("--mini-height", (mini?.getBoundingClientRect().height || 0) + "px");
    }
    size();
    if (!mini) return;
    const observer = new ResizeObserver(size);
    observer.observe(mini);
    return () => observer.disconnect();
  }, [current?._id]);

  return <main ref={page} className="song-detail-page" style={palette} onError={e => {
    if (e.target instanceof HTMLImageElement && layers.url && e.target.src === layers.url) setFailed(old => old.includes(layers.url) ? old : [...old, layers.url]);
  }}>
    <Hero song={song} layers={layers}>
      {loading ? <div role="status" className="inside-loading" aria-label="Đang tải bài hát">
        <span className="inside-loading__status"><i /> Đang mở không gian âm nhạc</span>
        <div className="inside-loading__identity">
          <div className="inside-loading__cover inside-skeleton" />
          <div className="inside-loading__copy"><i className="inside-skeleton" /><i className="inside-skeleton" /><i className="inside-skeleton" /><i className="inside-skeleton" />
            <div className="inside-loading__facts"><i className="inside-skeleton"/><i className="inside-skeleton"/><i className="inside-skeleton"/></div>
          </div>
        </div>
        <div className="inside-loading__player"><i className="inside-skeleton"/><div><i className="inside-skeleton"/><i className="inside-skeleton"/></div></div>
      </div> : <div className="inside-error">
        <h1>{status === "missing" ? "Không tìm thấy bài hát" : "Không thể tải bài hát"}</h1>
        <p role="alert">{message}</p>
        {status === "error" && <button onClick={retry}>Thử lại</button>}
      </div>}
    </Hero>
    {song && <Content key={song._id} song={song} />}
    {loading && <div className="inside-bento inside-loading-content" aria-hidden="true">
      <div className="inside-main"><div className="inside-skeleton inside-loading-card"><i/><i/><i/></div><div className="inside-skeleton inside-loading-card"><i/><i/></div></div>
      <aside><div className="inside-skeleton inside-loading-card"><i/><i/><i/><i/></div><div className="inside-skeleton inside-loading-card"><i/><i/><i/></div></aside>
    </div>}
  </main>;
}
