import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { AudioLines, ChevronDown, Disc3, Droplet, History, Info, ListMusic, Maximize, Minimize, Moon, Mic2, Pause, Play, Repeat1, Shuffle, SkipBack, SkipForward, SlidersHorizontal, Waves, X } from "lucide-react";
import AlbumCover from "../AlbumCover";
import FavoriteSongButton from "../FavoriteSongButton";
import ListeningHistory from "../ListeningHistory";
import { MusicVolume } from "../MusicControls";
import SongAlbum from "../SongAlbum";
import SongArtist from "../SongArtist";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import { formatPlaybackTime } from "../../utils/formatPlaybackTime";
import { getMediaUrl } from "../../utils/mediaUrl";
import songApi from "../../services/songApi";
import { parseLyrics } from "../../utils/lyrics";
import StudioLyrics from "./StudioLyrics";
import StudioStage, { StudioAtmosphere } from "./StudioStage";
import "./studio-player.css";
import "./studio-dock.css";

const modes = [
  { id: "fluid", label: "Fluid", Icon: Waves },
  { id: "orbit", label: "Orbit", Icon: Disc3 },
  { id: "liquid", label: "Aurora", Icon: Droplet },
  { id: "halo", label: "Spectrum", Icon: AudioLines },
  { id: "pure", label: "Minimal", Icon: Moon },
];

function Waveform({ data, progress }) {
  const gradient = useId();
  return <svg className="studio-timeline__waveform" aria-hidden="true"
    viewBox={`0 0 ${data.width} 100`} preserveAspectRatio="none">
    <defs><linearGradient id={gradient}><stop stopColor="var(--dock-light)" /><stop offset="1" stopColor="var(--studio-gold)" /></linearGradient></defs>
    <path className="studio-timeline__waveform-track" d={data.path} />
    <path className="studio-timeline__waveform-played" d={data.path}
      style={{ clipPath: `inset(0 ${100 - progress}% 0 0)`, stroke: `url(#${gradient})` }} />
  </svg>;
}

function StudioTimeline({ player }) {
  const { duration, position, song, seek } = player;
  const [hover, setHover] = useState(null);
  const [draft, setDraft] = useState(null);
  const dragging = useRef(false);
  const [compact, setCompact] = useState(() => matchMedia("(max-width: 650px)").matches);
  useEffect(() => {
    const media = matchMedia("(max-width: 650px)");
    const sync = () => setCompact(media.matches);
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  const canSeek = Number.isFinite(duration) && duration > 0;
  const metadataDuration = Number.isFinite(song.durationSeconds) && song.durationSeconds > 0 ? song.durationSeconds : 0;
  const total = canSeek ? duration : metadataDuration;
  const progress = total ? Math.max(0, Math.min(100, ((draft ?? position) / total) * 100)) : 0;
  const preview = draft !== null && total ? draft / total : hover;
  const waveform = useMemo(() => {
    const peaks = song.peaks;
    if (!Array.isArray(peaks) || !peaks.length || !peaks.every(Number.isFinite)) return null;
    const count = Math.min(peaks.length, compact ? 84 : 192);
    const path = Array.from({ length: count }, (_, index) => {
      const begin = Math.floor(index * peaks.length / count);
      const end = Math.floor((index + 1) * peaks.length / count);
      const peak = Math.max(...peaks.slice(begin, end));
      const height = Math.max(4, Math.min(100, peak * 100));
      const x = index * 4 + 2;
      return `M ${x} ${(100 - height) / 2} v ${height}`;
    }).join(" ");
    return { width: count * 4, path };
  }, [song.peaks, compact]);
  return <div className="studio-timeline">
    <div className="studio-timeline__rail" data-dragging={draft !== null} data-waveform={Boolean(waveform)} style={{ "--studio-progress": `${progress}%` }} onPointerLeave={() => setHover(null)}>
      {waveform && <Waveform data={waveform} progress={progress} />}
      {waveform && <i className="studio-timeline__head" aria-hidden="true" />}
      <input type="range" min="0" max={total || 1} step=".1" value={Math.min(draft ?? position, total || 1)}
        aria-label="Vị trí phát" aria-valuetext={formatPlaybackTime(draft ?? position)} disabled={!canSeek}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          dragging.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerUp={(event) => {
          if (!dragging.current) return;
          dragging.current = false;
          seek(Number(event.currentTarget.value));
          setDraft(null);
        }}
        onPointerCancel={() => { dragging.current = false; setDraft(null); }}
        onBlur={() => { dragging.current = false; setDraft(null); }}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (dragging.current) setDraft(next);
          else seek(next);
        }}
        onPointerMove={(event) => {
          if (!canSeek || event.pointerType !== "mouse") return;
          const rect = event.currentTarget.getBoundingClientRect();
          setHover(Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)));
        }} />
      {canSeek && preview !== null && <span className="studio-timeline__tooltip" style={{ left: `${Math.max(5, Math.min(95, preview * 100))}%` }} aria-hidden="true">
        {formatPlaybackTime(preview * total)}
      </span>}
    </div>
    <div className="studio-timeline__times"><span>{formatPlaybackTime(draft ?? position)}</span><span>{total ? formatPlaybackTime(total) : song.duration ?? "—"}</span></div>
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
  const [mode, setMode] = useState(reduced ? "pure" : "fluid");
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const lyricsButton = useRef(null);
  const lyricsPanel = useRef(null);
  const lyricsExit = useRef(null);
  const layoutBeforeLyrics = useRef(null);
  const [lyricsResponse, setLyricsResponse] = useState(null);
  const lyricsSource = song.lyrics === undefined && lyricsResponse?.id === song._id ? lyricsResponse?.value : song.lyrics;
  const lyrics = useMemo(() => parseLyrics(lyricsSource), [lyricsSource]);

  useEffect(() => {
    if (song.lyrics !== undefined) return;
    const controller = new AbortController();
    songApi.getSongById(song._id, { signal: controller.signal }).then(response => {
      if (!controller.signal.aborted) setLyricsResponse({ id: song._id, value: response.data?.lyrics });
    }, () => {});
    return () => controller.abort();
  }, [song._id, song.lyrics]);

  useEffect(() => () => {
    lyricsExit.current?.revert();
    lyricsExit.current = null;
  }, [song._id]);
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

  useLayoutEffect(() => {
    const positions = layoutBeforeLyrics.current;
    layoutBeforeLyrics.current = null;
    if (!positions || reduced) return;
    const context = gsap.context(() => {
      for (const [element, previous] of positions) {
        const next = element.getBoundingClientRect();
        gsap.from(element, {
          x: previous.left - next.left,
          y: previous.top - next.top,
          duration: .37,
          ease: "power3.out",
          clearProps: "transform",
        });
      }
    }, shellRef.current);
    return () => context.revert();
  }, [lyricsOpen, reduced, shellRef]);
  function toggleLyrics() {
    function capture() {
      if (reduced) return;
      layoutBeforeLyrics.current = Array.from(
        shellRef.current.querySelectorAll(".studio-controls"),
        element => [element, element.getBoundingClientRect()],
      );
    }
    if (!lyricsOpen) {
      capture();
      setCinema(false);
      setIdle(false);
      setLyricsOpen(true);
      return;
    }
    const finish = () => {
      lyricsExit.current = null;
      capture();
      setLyricsOpen(false);
      lyricsButton.current?.focus({ preventScroll: true });
    };
    if (reduced || !lyricsPanel.current) finish();
    else if (!lyricsExit.current) lyricsExit.current = gsap.to(lyricsPanel.current, {
      opacity: 0, x: 12, duration: .18, ease: "power2.in", onComplete: finish,
    });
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
  return <div className="immersive-studio" ref={shellRef} data-cinema={cinema} data-idle={idle} data-playing={player.playing} data-visual={mode} data-lyrics={lyricsOpen}
    onPointerMove={userActivity} onPointerDown={userActivity} onKeyDown={userActivity} onFocusCapture={userActivity}>
    <StudioAtmosphere artwork={cover} previous={artwork.previous} />
    <header className="studio-chrome">
      <button ref={collapseRef} type="button" className="studio-icon" onClick={dismiss} title="Thu nhỏ trình phát" aria-label="Thu nhỏ trình phát">
        <ChevronDown size={23} aria-hidden="true" />
      </button>
      <div className="studio-chrome__label"><span>Let’s Hear / Listening Studio</span><strong>Đang nghe</strong></div>
      <div className="studio-chrome__actions">
        <button type="button" className="studio-cinema" aria-pressed={cinema} onClick={toggleCinema}>
          {cinema ? <Minimize size={16} /> : <Maximize size={16} />} Cinema
        </button>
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
        <div className="studio-controls" data-flip-id="studio-controls" data-studio-flip-id="controls">
          <div className="studio-now">
            <div className="studio-now__art">
              {artwork.previous && artwork.previous !== cover && <img key={artwork.previous} src={artwork.previous} alt="" />}
              <AlbumCover key={song._id} coverImage={song.coverImage} />
            </div>
            <div className="studio-info__title" data-flip-id="studio-title" data-studio-flip-id="title">
              <h1 data-direction={artwork.direction}><span key={song._id}>{song.title}</span></h1>
              <div className="studio-info__metadata" key={song._id}>
                <SongArtist song={song} className="studio-info__artist" />
                <SongAlbum song={song} className="studio-info__album" />
              </div>
            </div>
            <FavoriteSongButton key={song._id} song={song} onNavigate={dismiss} />
          </div>
          <StudioTimeline key={song._id} player={player} />
          <div className="studio-controls__transport" role="group" aria-label="Điều khiển phát nhạc">
            <button type="button" className="studio-icon" aria-label="Phát ngẫu nhiên" title="Phát ngẫu nhiên" aria-pressed={player.shuffle} onClick={player.toggleShuffle}><Shuffle size={20} /></button>
            <button type="button" className="studio-icon" aria-label="Bài trước" title="Bài trước" disabled={!player.hasPrevious} onClick={() => player.skip(-1)}><SkipBack size={26} fill="currentColor" /></button>
            <button type="button" className="studio-play" aria-label={player.playing ? "Tạm dừng" : "Phát bài hát"} title={player.playing ? "Tạm dừng" : "Phát bài hát"}
              onClick={() => { if (mode !== "pure" && !matchMedia("(prefers-reduced-motion: reduce)").matches) meter.activate(); player.toggle(); }}>
              <span aria-hidden="true" className="studio-play-glyph" />
            </button>
            <button type="button" className="studio-icon" aria-label="Bài tiếp theo" title="Bài tiếp theo" disabled={!player.hasNext} onClick={() => player.skip(1)}><SkipForward size={26} fill="currentColor" /></button>
            <button type="button" className="studio-icon" aria-label="Lặp lại bài hát" title="Lặp lại bài hát" aria-pressed={player.repeat} onClick={player.toggleRepeat}><Repeat1 size={20} /></button>
          </div>
          <div className="studio-controls__extra">
            <MusicVolume />
            <button ref={lyricsButton} type="button" className="studio-icon studio-lyrics-toggle" aria-label="Lời bài hát" title="Lời bài hát"
              aria-pressed={lyricsOpen} aria-controls={lyricsOpen ? "studio-lyrics" : undefined} disabled={!lyricsOpen && lyrics.kind === "empty"} onClick={toggleLyrics}><Mic2 size={19} /></button>
            <button type="button" className="studio-icon" title="Hàng đợi" aria-label="Hàng đợi" aria-expanded={drawer === "queue"} onClick={(event) => openDrawer("queue", event)}><ListMusic size={19} /></button>
            <Link aria-label="Chi tiết bài hát" title="Chi tiết bài hát" className="studio-detail-link" to={`/songs/${encodeURIComponent(song._id)}`} onClick={dismiss}><Info size={20} /></Link>
          </div>
          <p className="studio-analysis" data-live={analysis && player.playing}>{audioStatus}</p>
          {player.error && <p className="studio-error" role="alert">{player.error}</p>}
        </div>
      </section>
      {lyricsOpen && <div ref={lyricsPanel} className="studio-lyrics-pane">
        <StudioLyrics key={song._id} lyrics={lyrics} player={player} reduced={reduced} analysis={analysis && mode !== "pure"} onClose={toggleLyrics} />
      </div>}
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
