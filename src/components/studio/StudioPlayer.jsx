import VisualStudio from "./VisualStudio";
import { defaults, readVisuals } from "./visualSettings";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { AudioLines, ChevronDown, Disc3, Droplet, History, Info, ListMusic, Maximize, Minimize, Moon, Mic2, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, SlidersHorizontal, Waves, X, Volume2, VolumeX } from "lucide-react";
import ActivityPanel from "./ActivityPanel";
import AlbumCover from "../AlbumCover";
import FavoriteSongButton from "../FavoriteSongButton";
import { MusicVolume } from "../MusicControls";
import SongAlbum from "../SongAlbum";
import SongArtist from "../SongArtist";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import StudioTimeline from "./StudioTimeline";
import { getMediaUrl } from "../../utils/mediaUrl";
import songApi from "../../services/songApi";
import { parseLyrics } from "../../utils/lyrics";
import StudioLyrics from "./StudioLyrics";
import PlayerSurface from "./PlayerSurface";
import StudioStage from "./StudioStage";
import "./studio-player.css";
import "./studio-dock.css";

const modes = [
  { id: "fluid", label: "Fluid", Icon: Waves },
  { id: "orbit", label: "Orbit", Icon: Disc3 },
  { id: "liquid", label: "Aurora", Icon: Droplet },
  { id: "halo", label: "Spectrum", Icon: AudioLines },
  { id: "pure", label: "Minimal", Icon: Moon },
];


function ModeButtons({ mode, select, reduced }) {
  return <div className="studio-modes" style={{ "--selected": modes.findIndex(item => item.id === mode) }} role="group" aria-label="Kiểu visualizer">
    {modes.map(({ id, label, Icon }) => <button key={id} type="button" aria-pressed={id === mode} disabled={reduced && id !== "pure"} onClick={() => select(id)}>
      <Icon size={16} aria-hidden="true" /> <span>{label}</span>
    </button>)}
  </div>;
}

export default function StudioPlayer({ sheet, art, onFull, initialQueue, initialLyrics = false, meter, dismiss, collapseRef, drawerCloseRef, shellRef }) {
  const player = useMusicPlayer();
  const song = player.song;
  const [reduced, setReduced] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const settingsKey = "letshear:visual:v1:" + player.historyCache.accountId;
  const [visuals, setVisuals] = useState(() => readVisuals(settingsKey));
  const [saved, setSaved] = useState(true);
  const preview = useRef(null);
  const mode = reduced ? "pure" : visuals.mode;
  const values = visuals.profiles[mode];
  function change(patch) {
    setVisuals(previous => ({ ...previous, profiles: { ...previous.profiles,
      [mode]: { ...previous.profiles[mode], ...patch } } }));
  }
  const pendingSave = useRef(null);
  useEffect(() => () => pendingSave.current?.(), []);
  useEffect(() => {
    const save = () => {
      pendingSave.current = null;
      try { localStorage.setItem(settingsKey, JSON.stringify(visuals)); setSaved(true); }
      catch { setSaved(false); }
    };
    pendingSave.current = save;
    const timer = setTimeout(save, 160);
    window.addEventListener("pagehide", save);
    return () => {
      window.removeEventListener("pagehide", save);
      clearTimeout(timer);
    };
  }, [settingsKey, visuals]);
  const [lyricsOpen, setLyricsOpen] = useState(initialLyrics);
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
  const [drawer, setDrawer] = useState(initialQueue ? "queue" : null);
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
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
      if (query.matches) meter.deactivate();
      else if (visuals.mode !== "pure") meter.activate();
    }
    if (visuals.mode === "pure") meter.deactivate();
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, [meter, visuals.mode]);

  const drawerOpen = Boolean(drawer);
  useEffect(() => {
    let exit;
    function finish() {
      setDrawer(null);
      drawerTrigger.current?.focus({ preventScroll: true });
    }
    drawerCloseRef.current = drawerOpen ? () => {
      if (exit) return;
      const panel = drawerPanel.current;
      if (!panel?.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) { finish(); return; }
      const mobile = matchMedia("(max-width: 680px)").matches;
      exit = panel.animate([{ opacity: 1, transform: "translate(0, 0)" },
        { opacity: 0, transform: mobile ? "translateY(24px)" : "translateX(24px)" }],
      { duration: 220, easing: "ease-in", fill: "forwards" });
      exit.onfinish = finish;
    } : null;
    if (drawerOpen) closeDrawer.current?.focus({ preventScroll: true });
    return () => { drawerCloseRef.current = null; exit?.cancel(); };
  }, [drawerOpen, drawerCloseRef]);

  function selectMode(next) {
    setVisuals(previous => ({ ...previous, mode: next }));
    if (next === "pure") meter.deactivate();
    else if (!matchMedia("(prefers-reduced-motion: reduce)").matches) meter.activate();
  }

  function openDrawer(name, event) {
    if (drawer === name) {
      drawerCloseRef.current?.();
      return;
    }
    drawerTrigger.current = event.currentTarget;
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

  async function toggleNative() {
    try {
      if (document.fullscreenElement === shellRef.current) await document.exitFullscreen();
      else if (shellRef.current?.requestFullscreen) await shellRef.current.requestFullscreen();
    } catch {
      // Keep Listening Studio open if the browser blocks fullscreen.
    }
  }

  const audioStatus = mode === "pure" ? "Chế độ tĩnh" : analysis && player.playing
    ? "Đang phân tích âm thanh" : player.playing ? "Hiệu ứng nền · chưa có tín hiệu phân tích" : "Đang tạm dừng";
  const drawerTitle = drawer === "queue" ? "Hàng đợi" : drawer === "history" ? "Lịch sử nghe" : "Hiệu ứng hình ảnh";
  return <div className="immersive-studio" data-sheet={sheet} style={art.colors} ref={shellRef} data-playing={player.playing} data-visual={mode} data-lyrics={lyricsOpen}>
    <PlayerSurface art={art}/>
    <header className="studio-chrome">
      <button ref={collapseRef} type="button" className="studio-icon" onClick={dismiss} title="Thu nhỏ trình phát" aria-label="Thu nhỏ trình phát">
        <ChevronDown size={23} aria-hidden="true" />
      </button>
      {sheet ? <>
        <span className="sheet-label">Đang phát</span>
        <div className="studio-chrome__actions">
          <button className="studio-icon" aria-label="Mở Listening Studio" title="Mở Listening Studio" onClick={() => onFull()}><Maximize size={19}/></button>
          <button className="studio-icon" aria-label="Dừng và đóng trình phát" title="Dừng và đóng trình phát" onClick={player.close}><X size={20}/></button>
        </div>
      </> : <>
      <div className="studio-chrome__label"><span>Let’s Hear / Listening Studio</span><strong>{player.listening.room ? "Nghe chung · " + player.listening.room._id.slice(-6) : "Đang nghe"}</strong></div>
      <div className="studio-chrome__actions">
        <button type="button" className="studio-icon" title="Lịch sử nghe" aria-label="Lịch sử nghe" aria-expanded={drawer === "history"} onClick={(event) => openDrawer("history", event)}><History size={19} /></button>
        <button type="button" className="studio-icon" title="Hiệu ứng hình ảnh" aria-label="Hiệu ứng hình ảnh" aria-expanded={drawer === "effects"} onClick={(event) => openDrawer("effects", event)}><SlidersHorizontal size={19} /></button>
        {document.fullscreenEnabled && <button type="button" className="studio-icon studio-native" onClick={() => void toggleNative()} aria-pressed={nativeFullscreen}
          aria-label={nativeFullscreen ? "Thoát toàn màn hình" : "Bật toàn màn hình"} title={nativeFullscreen ? "Thoát toàn màn hình" : "Bật toàn màn hình"}>
          {nativeFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
        </button>}
      </div>
      </>}
    </header>

    <div className="studio-layout">
      {sheet ? <div className="sheet-art" data-flip-id="studio-art" data-studio-flip-id="art"
        style={{"--dir":artwork.direction}}>
        <AlbumCover key={song._id} coverImage={song.coverImage}/>
      </div> : <div className="studio-visual">
        <StudioStage settings={values} quality={visuals.quality} preview={preview} previewOpen={drawer === "effects"} song={song} previous={artwork.previous} mode={mode} playing={player.playing} meter={meter}
          onAnalysis={setAnalysis} shellRef={shellRef} direction={artwork.direction} />
        <div className="studio-visual__modes"><ModeButtons mode={mode} select={selectMode} reduced={reduced} /></div>
      </div>}
      <section className="studio-info" aria-label="Bài hát và điều khiển">
        <div className="studio-controls">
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
            <button type="button" className="studio-icon" aria-label="Phát ngẫu nhiên" title="Phát ngẫu nhiên" aria-pressed={player.shuffle} disabled={!!player.listening.room} onClick={player.toggleShuffle}><Shuffle size={20} /></button>
            <button type="button" className="studio-icon" aria-label="Bài trước" title="Bài trước" disabled={!player.hasPrevious} onClick={() => player.skip(-1)}><SkipBack size={26} fill="currentColor" /></button>
            <button type="button" className="studio-play" disabled={player.roomLocked && !player.canJoinAudio} aria-label={player.playing ? "Tạm dừng" : "Phát bài hát"} title={player.playing ? "Tạm dừng" : "Phát bài hát"}
              onClick={() => { if (!sheet && mode !== "pure" && !matchMedia("(prefers-reduced-motion: reduce)").matches) meter.activate(); player.toggle(); }}>
              <span aria-hidden="true" className="studio-play-glyph" />
            </button>
            <button type="button" className="studio-icon" aria-label="Bài tiếp theo" title="Bài tiếp theo" disabled={!player.hasNext} onClick={() => player.skip(1)}><SkipForward size={26} fill="currentColor" /></button>
            <button type="button" className="studio-icon" aria-label={player.repeatMode === "ALL" ? "Lặp toàn bộ" : player.repeatMode === "ONE" ? "Lặp một bài" : "Tắt lặp"} title={player.repeatMode === "ALL" ? "Lặp toàn bộ" : player.repeatMode === "ONE" ? "Lặp một bài" : "Tắt lặp"} aria-pressed={player.repeat} disabled={!!player.listening.room} onClick={player.toggleRepeat}>{player.repeatMode === "ONE" ? <Repeat1 size={20}/> : <Repeat size={20}/>}</button>
          </div>
          {sheet && <div className="sheet-volume">
            <button className="studio-icon" aria-label={player.muted ? "Bật tiếng" : "Tắt tiếng"} onClick={player.toggleMute}>
              {player.muted || !player.volume ? <VolumeX size={19}/> : <Volume2 size={19}/>}
            </button>
            <input type="range" aria-label="Âm lượng" min="0" max="100" value={player.muted ? 0 : Math.round(player.volume*100)}
              style={{"--level":(player.muted ? 0 : player.volume*100) + "%"}}
              onInput={event => player.changeVolume(Number(event.currentTarget.value)/100)}
              onChange={event => player.changeVolume(Number(event.currentTarget.value)/100)}/>
          </div>}
          <div className="studio-controls__extra">
            {!sheet && <MusicVolume />}
            <button ref={lyricsButton} type="button" className="studio-icon studio-lyrics-toggle" aria-label="Lời bài hát" title="Lời bài hát"
              aria-pressed={lyricsOpen} aria-controls={lyricsOpen ? "studio-lyrics" : undefined} disabled={!lyricsOpen && lyrics.kind === "empty"} onClick={sheet ? () => onFull("lyrics") : toggleLyrics}><Mic2 size={19} /></button>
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
      <button type="button" tabIndex={-1} className="studio-drawer-shade" data-activity={drawer !== "effects"} aria-label="Đóng bảng" onClick={() => drawerCloseRef.current?.()} />
      <aside ref={drawerPanel} className="studio-drawer" data-studio={drawer === "effects"} data-activity={drawer !== "effects"} key={drawer === "effects" ? drawer : "activity"} aria-label={drawer === "effects" ? drawerTitle : "Phiên nghe của bạn"}>
        {drawer === "effects" ?
          <VisualStudio mode={mode} values={values} quality={visuals.quality} change={change}
            setQuality={quality => setVisuals(previous => ({ ...previous, quality }))} reset={() => change(defaults)}
            preview={preview} cover={cover} status={audioStatus} reduced={reduced} saved={saved}
            closeRef={closeDrawer} close={() => drawerCloseRef.current?.()}>
            <ModeButtons mode={mode} select={selectMode} reduced={reduced}/>
          </VisualStudio> :
          <ActivityPanel tab={drawer} onTab={setDrawer} player={player} dismiss={dismiss} art={art} closeRef={closeDrawer} onClose={() => drawerCloseRef.current?.()}/>}
      </aside>
    </>}
  </div>;
}
