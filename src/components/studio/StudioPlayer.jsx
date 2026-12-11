import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { AudioLines, ChevronDown, Disc3, Droplet, History, ListMusic, Maximize, Minimize, Moon, Pause, Play, Repeat1, Shuffle, SkipBack, SkipForward, SlidersHorizontal, Sparkles, X } from "lucide-react";
import AlbumCover from "../AlbumCover";
import FavoriteSongButton from "../FavoriteSongButton";
import ListeningHistory from "../ListeningHistory";
import { MusicVolume } from "../MusicControls";
import SongAlbum from "../SongAlbum";
import SongArtist from "../SongArtist";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import { formatPlaybackTime } from "../../utils/formatPlaybackTime";
import { getMediaUrl } from "../../utils/mediaUrl";
import StudioStage, { StudioAtmosphere } from "./StudioStage";
import "./studio-player.css";

const modes = [
  { id: "halo", label: "Spectrum", Icon: AudioLines },
  { id: "liquid", label: "Liquid", Icon: Droplet },
  { id: "universe", label: "Universe", Icon: Sparkles },
  { id: "vinyl", label: "Vinyl", Icon: Disc3 },
  { id: "pure", label: "Pure", Icon: Moon },
];

function Waveform({ data, progress }) {
  return <svg className="studio-timeline__waveform" aria-hidden="true"
    viewBox={`0 0 ${data.width} 100`} preserveAspectRatio="none">
    <path className="studio-timeline__waveform-track" d={data.path} />
    <path className="studio-timeline__waveform-played" d={data.path}
      style={{ clipPath: `inset(0 ${100 - progress}% 0 0)` }} />
  </svg>;
}

function StudioTimeline({ player }) {
  const { duration, position, song, seek } = player;
  const [hover, setHover] = useState(null);
  const canSeek = Number.isFinite(duration) && duration > 0;
  const metadataDuration = Number.isFinite(song.durationSeconds) && song.durationSeconds > 0 ? song.durationSeconds : 0;
  const total = canSeek ? duration : metadataDuration;
  const progress = total ? Math.max(0, Math.min(100, (position / total) * 100)) : 0;
  const waveform = useMemo(() => {
    const peaks = song.peaks;
    if (!Array.isArray(peaks) || !peaks.length || !peaks.every(Number.isFinite)) return null;
    const path = peaks.map((peak, index) => {
      const height = Math.max(2, Math.min(100, peak * 100));
      return `M ${index * 4 + .5} ${(100 - height) / 2} h 3 v ${height} h -3 z`;
    }).join(" ");
    return { width: peaks.length * 4, path };
  }, [song.peaks]);
  return <div className="studio-timeline">
    <div className="studio-timeline__rail" data-waveform={Boolean(waveform)} style={{ "--studio-progress": `${progress}%` }} onPointerLeave={() => setHover(null)}>
      {waveform && <Waveform data={waveform} progress={progress} />}
      <input type="range" min="0" max={total || 1} step=".1" value={Math.min(position, total || 1)}
        aria-label="Vị trí phát" aria-valuetext={formatPlaybackTime(position)} disabled={!canSeek}
        onChange={(event) => seek(Number(event.target.value))}
        onPointerMove={(event) => {
          if (!canSeek || event.pointerType !== "mouse") return;
          const rect = event.currentTarget.getBoundingClientRect();
          setHover(Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)));
        }} />
      {canSeek && hover !== null && <span className="studio-timeline__tooltip" style={{ left: `${Math.max(5, Math.min(95, hover * 100))}%` }} aria-hidden="true">
        {formatPlaybackTime(hover * total)}
      </span>}
    </div>
    <div className="studio-timeline__times"><span>{formatPlaybackTime(position)}</span><span>{total ? formatPlaybackTime(total) : song.duration ?? "—"}</span></div>
  </div>;
}

function StudioQueue({ player, dismiss }) {
  const current = player.queue.findIndex(item => item._id === player.song._id);
  const upcoming = current < 0 ? [] : player.queue.slice(current + 1);
  const rows = [player.song, ...upcoming];
  return <>
    <p className="studio-drawer__subtitle">Đang nghe · {upcoming.length} bài tiếp theo</p>
    <ol className="studio-queue">
      {rows.map(track => {
        const active = track._id === player.song._id;
        const playing = active && player.playing;
        return <li key={track._id} data-current={active}>
          <AlbumCover coverImage={track.coverImage} />
          <div><Link to={`/songs/${encodeURIComponent(track._id)}`} onClick={dismiss}>{track.title}</Link><span>{track.artistDetails?.name ?? track.artist}</span></div>
          <span className="studio-queue__duration">{track.duration}</span>
          <button type="button" disabled={!track.audioFile} aria-label={`${playing ? "Tạm dừng" : "Phát"} ${track.title}`}
            onClick={() => active ? player.toggle() : player.playFromQueue(track._id)}>
            {playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
          </button>
        </li>;
      })}
    </ol>
  </>;
}

function ModeButtons({ mode, select, reduced }) {
  return <div className="studio-modes" role="group" aria-label="Kiểu visualizer">
    {modes.map(({ id, label, Icon }) => <button key={id} type="button" aria-pressed={id === mode} disabled={reduced && id !== "pure"} onClick={() => select(id)}>
      <Icon size={16} aria-hidden="true" /> <span>{label}</span>
    </button>)}
  </div>;
}

export default function StudioPlayer({ meter, dismiss, collapseRef, drawerCloseRef, shellRef }) {
  const player = useMusicPlayer();
  const song = player.song;
  const [reduced, setReduced] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [mode, setMode] = useState(reduced ? "pure" : "halo");
  const [drawer, setDrawer] = useState(null);
  const [cinema, setCinema] = useState(false);
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
  const [idle, setIdle] = useState(false);
  const [analysis, setAnalysis] = useState(false);
  const cover = getMediaUrl(song.coverImage);
  const [artwork, setArtwork] = useState({ id: song._id, url: cover, previous: null, direction: 1 });

  if (artwork.id !== song._id) {
    const old = player.queue.findIndex(track => track._id === artwork.id);
    const next = player.queue.findIndex(track => track._id === song._id);
    setArtwork({ id: song._id, url: cover, previous: artwork.url, direction: next >= 0 && old >= 0 && next < old ? -1 : 1 });
  }

  const closeDrawer = useRef(null);
  const drawerPanel = useRef(null);
  const drawerTrigger = useRef(null);
  const idleTimer = useRef(null);
  const lastActivity = useRef(0);

  useLayoutEffect(() => {
    const root = shellRef.current;
    if (!root || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const context = gsap.context(() => {
      gsap.timeline({ defaults: { ease: "power3.out" } })
        .fromTo(".studio-info h1 > span", { yPercent: 105 }, { yPercent: 0, duration: .61 })
        .fromTo(".studio-info__metadata > *", { y: 8, opacity: .2 }, { y: 0, opacity: 1, duration: .41, stagger: .06 }, .14);
    }, root);
    return () => context.revert();
  }, [song._id, shellRef]);

  useEffect(() => {
    function sync() { setNativeFullscreen(document.fullscreenElement === shellRef.current); }
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, [shellRef]);

  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    function change() {
      setReduced(query.matches);
      if (query.matches) { setMode("pure"); meter.deactivate(); }
    }
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, [meter]);

  useEffect(() => () => clearTimeout(idleTimer.current), []);
  useEffect(() => {
    let exit;
    function finish() {
      setDrawer(null);
      drawerTrigger.current?.focus({ preventScroll: true });
    }
    drawerCloseRef.current = drawer ? () => {
      if (exit) return;
      const panel = drawerPanel.current;
      if (!panel?.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) { finish(); return; }
      const mobile = matchMedia("(max-width: 650px)").matches;
      exit = panel.animate([{ transform: "translate(0, 0)" },
        { transform: mobile ? "translateY(100%)" : "translateX(100%)" }],
      { duration: 220, easing: "ease-in", fill: "forwards" });
      exit.onfinish = finish;
    } : null;
    if (drawer) closeDrawer.current?.focus({ preventScroll: true });
    return () => { drawerCloseRef.current = null; exit?.cancel(); };
  }, [drawer, drawerCloseRef]);

  function userActivity(event) {
    if (reduced || (!cinema && !idle)) return;
    const now = performance.now();
    if (event.type === "pointermove" && !idle && now - lastActivity.current < 150) return;
    lastActivity.current = now;
    setIdle(false);
    clearTimeout(idleTimer.current);
    if (cinema && !drawer && !document.activeElement?.matches(".studio-chrome :focus-visible,.studio-controls :focus-visible")) {
      idleTimer.current = setTimeout(() => {
        if (!document.activeElement?.matches(".studio-chrome :focus-visible,.studio-controls :focus-visible")) setIdle(true);
      }, 3600);
    }
  }

  function selectMode(next) {
    setMode(next);
    if (next === "pure") meter.deactivate();
    else if (!matchMedia("(prefers-reduced-motion: reduce)").matches) meter.activate();
  }

  function openDrawer(name, event) {
    if (drawer === name) {
      drawerCloseRef.current?.();
      return;
    }
    drawerTrigger.current = event.currentTarget;
    setIdle(false);
    setDrawer(name);
  }

  function toggleCinema() {
    setCinema(value => !value);
    setIdle(false);
  }

  async function toggleNative() {
    try {
      if (document.fullscreenElement === shellRef.current) await document.exitFullscreen();
      else if (shellRef.current?.requestFullscreen) await shellRef.current.requestFullscreen();
    } catch {
      setCinema(true);
    }
  }

  const audioStatus = mode === "pure" ? "Chế độ tĩnh" : analysis && player.playing
    ? "Đang phân tích âm thanh" : player.playing ? "Hiệu ứng nền · chưa có tín hiệu phân tích" : "Đang tạm dừng";
  const drawerTitle = drawer === "queue" ? "Hàng đợi" : drawer === "history" ? "Lịch sử nghe" : "Hiệu ứng hình ảnh";
  return <div className="immersive-studio" ref={shellRef} data-cinema={cinema} data-idle={idle} data-playing={player.playing} data-visual={mode}
    onPointerMove={userActivity} onPointerDown={userActivity} onKeyDown={userActivity} onFocusCapture={userActivity}>
    <StudioAtmosphere artwork={cover} previous={artwork.previous} />
    <header className="studio-chrome">
      <button ref={collapseRef} type="button" className="studio-icon" onClick={dismiss} title="Thu nhỏ trình phát" aria-label="Thu nhỏ trình phát">
        <ChevronDown size={23} aria-hidden="true" />
      </button>
      <div className="studio-chrome__label"><span>Let’s Hear / Listening Studio</span><strong>Đang nghe</strong></div>
      <div className="studio-chrome__actions">
        <button type="button" className="studio-icon" title="Hàng đợi" aria-label="Hàng đợi" aria-expanded={drawer === "queue"} onClick={(event) => openDrawer("queue", event)}><ListMusic size={19} /></button>
        <button type="button" className="studio-icon" title="Lịch sử nghe" aria-label="Lịch sử nghe" aria-expanded={drawer === "history"} onClick={(event) => openDrawer("history", event)}><History size={19} /></button>
        <button type="button" className="studio-icon" title="Hiệu ứng hình ảnh" aria-label="Hiệu ứng hình ảnh" aria-expanded={drawer === "effects"} onClick={(event) => openDrawer("effects", event)}><SlidersHorizontal size={19} /></button>
        {document.fullscreenEnabled && <button type="button" className="studio-icon studio-native" onClick={() => void toggleNative()} aria-pressed={nativeFullscreen}
          aria-label={nativeFullscreen ? "Thoát toàn màn hình" : "Bật toàn màn hình"} title={nativeFullscreen ? "Thoát toàn màn hình" : "Bật toàn màn hình"}>
          {nativeFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
        </button>}
      </div>
    </header>

    <div className="studio-layout">
      <div className="studio-visual">
        <StudioStage song={song} previous={artwork.previous} mode={mode} playing={player.playing} meter={meter}
          onAnalysis={setAnalysis} shellRef={shellRef} direction={artwork.direction} />
        <div className="studio-visual__modes"><ModeButtons mode={mode} select={selectMode} reduced={reduced} /></div>
      </div>
      <section className="studio-info" aria-label="Bài hát và điều khiển">
        <div className="studio-info__title" data-flip-id="studio-title" data-studio-flip-id="title">
          <p>{song.genre || "Đang nghe"}</p>
          <h1 data-direction={artwork.direction}><span key={song._id}>{song.title}</span></h1>
          <div className="studio-info__metadata" key={song._id}>
            <SongArtist song={song} className="studio-info__artist" />
            <SongAlbum song={song} className="studio-info__album" />
          </div>
        </div>
        <div className="studio-controls" data-flip-id="studio-controls" data-studio-flip-id="controls">
          <StudioTimeline key={song._id} player={player} />
          <div className="studio-controls__transport" role="group" aria-label="Điều khiển phát nhạc">
            <button type="button" className="studio-icon" aria-label="Phát ngẫu nhiên" title="Phát ngẫu nhiên" aria-pressed={player.shuffle} onClick={player.toggleShuffle}><Shuffle size={20} /></button>
            <button type="button" className="studio-icon" aria-label="Bài trước" title="Bài trước" disabled={!player.hasPrevious} onClick={() => player.skip(-1)}><SkipBack size={23} /></button>
            <button type="button" className="studio-play" aria-label={player.playing ? "Tạm dừng" : "Phát bài hát"} title={player.playing ? "Tạm dừng" : "Phát bài hát"}
              onClick={() => { if (mode !== "pure" && !matchMedia("(prefers-reduced-motion: reduce)").matches) meter.activate(); player.toggle(); }}>
              {player.playing ? <Pause size={29} fill="currentColor" /> : <Play size={29} fill="currentColor" />}
            </button>
            <button type="button" className="studio-icon" aria-label="Bài tiếp theo" title="Bài tiếp theo" disabled={!player.hasNext} onClick={() => player.skip(1)}><SkipForward size={23} /></button>
            <button type="button" className="studio-icon" aria-label="Lặp lại bài hát" title="Lặp lại bài hát" aria-pressed={player.repeat} onClick={player.toggleRepeat}><Repeat1 size={20} /></button>
          </div>
          <div className="studio-controls__extra">
            <FavoriteSongButton key={song._id} song={song} onNavigate={dismiss} />
            <MusicVolume />
            <Link className="studio-detail-link" to={`/songs/${encodeURIComponent(song._id)}`} onClick={dismiss}>Chi tiết bài hát</Link>
            <button type="button" className="studio-cinema" aria-pressed={cinema} onClick={toggleCinema}>
              {cinema ? <Minimize size={16} /> : <Maximize size={16} />} Cinema
            </button>
          </div>
          <p className="studio-analysis" data-live={analysis && player.playing}>{audioStatus}</p>
          {player.error && <p className="studio-error" role="alert">{player.error}</p>}
        </div>
      </section>
    </div>

    {drawer && <>
      <button type="button" tabIndex={-1} className="studio-drawer-shade" aria-label="Đóng bảng" onClick={() => drawerCloseRef.current?.()} />
      <aside ref={drawerPanel} className="studio-drawer" key={drawer} aria-label={drawerTitle}>
        <header><h2>{drawerTitle}</h2><button ref={closeDrawer} type="button" className="studio-icon" aria-label="Đóng bảng" onClick={() => drawerCloseRef.current?.()}><X size={20} /></button></header>
        {drawer === "queue" && <StudioQueue player={player} dismiss={dismiss} />}
        {drawer === "history" && <ListeningHistory onNavigate={dismiss} showTime />}
        {drawer === "effects" && <>
          <ModeButtons mode={mode} select={selectMode} reduced={reduced} />
          <p className="studio-drawer__subtitle">{audioStatus}. Pure tắt chuyển động phản ứng với âm thanh.</p>
        </>}
      </aside>
    </>}
  </div>;
}
