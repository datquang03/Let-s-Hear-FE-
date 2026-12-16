import { useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { ArrowUpRight, Expand, GripHorizontal, Maximize, Minimize, Pause, PictureInPicture2,
  Play, RotateCcw, RotateCw, Volume2, VolumeX, X } from "lucide-react";
import useCinemaVideo, { videoId } from "./useCinemaVideo";
import { useCinemaLayout } from "./useCinemaLayout";
import heroFilm from "../../assets/hero-loop.mp4";
import poster from "../../assets/home-listener.jpg";
import "./cinema.css";

const title = "The Entire History Of Music";
const ambient = { mode: "HERO_DEFAULT" };
function transition(state, action) {
  const { mode } = state;
  if (mode === "CLOSED") return action === "expand" ? { mode: "CINEMA_EXPANDED" } : state;
  if (action === "close") return { mode: "CLOSED" };
  if (mode === "FULLSCREEN") return action === "exit" ? state.previous : state;
  if (action === "preview" && mode === "HERO_DEFAULT") return { mode: "HERO_IMMERSIVE" };
  if (action === "back" && mode === "HERO_IMMERSIVE") return ambient;
  if (action === "expand") return { mode: "CINEMA_EXPANDED" };
  if (action === "FULLSCREEN") return { mode: "FULLSCREEN", previous: state };
  if (mode === "CINEMA_EXPANDED" && ["minimize", "scroll-away"].includes(action))
    return { mode: "FLOATING_PLAYER", manual: action === "minimize" };
  if (mode === "FLOATING_PLAYER" && !state.manual && action === "scroll-back") return { mode: "CINEMA_EXPANDED", restoring: true };
  return state;
}

function clock(seconds) {
  return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
}

function Control({ label, children, ...props }) {
  return <button type="button" title={label} aria-label={label} {...props}>{children}</button>;
}

function HeroFilm({ enabled, onToggle, paused }) {
  const film = useRef(null);
  const [blocked, setBlocked] = useState(false);
  useLayoutEffect(() => {
    const node = film.current;
    let visible = false;
    let alive = true;
    function sync() {
      if (!enabled || paused || document.hidden || !visible) node.pause();
      else node.play().catch(error => {
        if (alive && error.name !== "AbortError") setBlocked(true);
      });
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(node);
    document.addEventListener("visibilitychange", sync);
    if (!enabled || paused) node.pause();
    return () => {
      alive = false;
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      node.pause();
    };
  }, [enabled, paused]);

  return <>
    <video ref={film} className="cinema-film" poster={poster} src={heroFilm}
      muted loop playsInline preload="metadata" aria-hidden="true"
      onPlaying={() => setBlocked(false)} />
    {enabled && <Control label={paused || blocked ? "Phát video nền" : "Tạm dừng video nền"}
      onClick={() => {
        if (blocked && !paused) film.current.play().catch(() => {});
        else onToggle();
      }}>{paused || blocked ? <Play /> : <Pause />}</Control>}
  </>;
}

function Dock({ video, mode, dispatch, fullscreen, close, expand }) {
  const { media: m } = video;
  const [hint, setHint] = useState(null);
  const [scrub, setScrub] = useState(null);
  const floating = mode === "FLOATING_PLAYER";
  const full = mode === "FULLSCREEN";
  const compact = mode === "HERO_IMMERSIVE";
  const elapsed = m.duration ? (scrub ?? m.time) / m.duration * 100 : 0;
  const play = <Control label={m.playing ? "Tạm dừng video" : "Phát video"} onClick={m.playing ? video.pause : video.play}>
    {m.playing ? <Pause /> : <Play />}</Control>;
  if (compact) return <div className="cinema-dock cinema-simple">
    {play}
    <button type="button" onClick={() => expand(true)}>
      <Volume2 /> Mở âm thanh
    </button>
    <button type="button" onClick={() => expand(false)}><Expand /> Xem cinematic</button>
    <button type="button" onClick={() => dispatch("back")}>Quay lại</button>
    <Control label="Đóng Cinema" onClick={close}><X /></Control>
  </div>;

  return <div className="cinema-dock">
    {!floating && <strong className="cinema-title">{title}</strong>}
    {!floating && <div className="cinema-track">
      <time>{clock(scrub ?? m.time)}</time>
      <div>
        <input type="range" style={{ "--cinema-played": elapsed + "%", "--buffer": m.buffer * 100 + "%" }}
          aria-label="Tiến trình video" min="0" max={m.duration} disabled={!m.duration}
          value={Math.min(scrub ?? m.time, m.duration)} step="1" aria-valuetext={clock(scrub ?? m.time)}
          onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setScrub(m.time); }}
          onChange={e => {
            if (scrub === null) video.seek(e.target.valueAsNumber);
            else setScrub(e.target.valueAsNumber);
          }}
          onPointerUp={e => { video.seek(e.currentTarget.valueAsNumber); setScrub(null); setHint(null); }}
          onPointerCancel={() => setScrub(null)}
          onPointerMove={e => {
            const rect = e.currentTarget.getBoundingClientRect();
            setHint(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
          }} onPointerLeave={() => setHint(null)} />
        {hint !== null && <output style={{ left: hint * 100 + "%" }}>{clock(hint * m.duration)}</output>}
      </div>
      <time>{clock(m.duration)}</time>
    </div>}
    <Control label="Lùi 15 giây" onClick={() => video.seek(video.time() - 15)}><RotateCcw /><small>15</small></Control>
    {play}
    <Control label="Tiến 15 giây" onClick={() => video.seek(video.time() + 15)}><RotateCw /><small>15</small></Control>
    <Control label={m.muted ? "Bật âm thanh" : "Tắt âm thanh"} onClick={() => video.sound(m.muted ? undefined : 0)}>
      {m.muted ? <VolumeX /> : <Volume2 />}
    </Control>
    {!floating && <>
      {video.systemVolume ? <small>Âm lượng thiết bị</small> :
        <input className="cinema-volume" type="range" min="0" max="100" value={m.muted ? 0 : m.volume}
          aria-label="Âm lượng video" onChange={e => video.sound(e.target.valueAsNumber)} />}
      {m.rates.length > 1 && <select aria-label="Tốc độ phát" value={m.rate} onChange={e => video.speed(Number(e.target.value))}>
        {m.rates.map(rate => <option key={rate} value={rate}>{rate}×</option>)}
      </select>}
    </>}
    {!full && <Control label={floating ? "Khôi phục Cinema" : "Thu nhỏ Cinema"}
      onClick={() => dispatch(floating ? "expand" : "minimize")}>{floating ? <Expand /> : <PictureInPicture2 />}</Control>}
    <Control className="cinema-full" label={full ? "Thoát toàn màn hình" : "Toàn màn hình"} onClick={fullscreen}>{full ? <Minimize /> : <Maximize />}</Control>
    <Control label="Đóng Cinema" onClick={close}><X /></Control>
  </div>;
}

export default function HomeCinemaHero() {
  const [{ mode, manual, restoring }, dispatch] = useReducer(transition, ambient);
  const { root, shell, heroSlot, screen, expanded, drag } = useCinemaLayout(mode, manual, dispatch, restoring);
  const host = useRef(null);
  const video = useCinemaVideo(host, mode, dispatch);
  const intent = useRef(null);
  const hoverUsed = useRef(false);
  const preview = mode === "HERO_IMMERSIVE";
  const closed = mode === "CLOSED";
  const [paused, setPaused] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const background = mode === "HERO_DEFAULT";

  function expand(withSound) {
    clearTimeout(intent.current);
    if (mode === "CINEMA_EXPANDED") {
      screen.current.scrollIntoView({ block: "start" });
      return;
    }
    if (!expanded && video.ready) {
      if (withSound) video.sound();
      if (preview && withSound) video.play();
    }
    dispatch("expand");
  }

  useEffect(() => {
    const el = shell.current;
    if (!expanded || !video.media.playing) return;
    let timer;
    function wake() {
      el.removeAttribute("data-idle");
      clearTimeout(timer);
      timer = setTimeout(() => { el.setAttribute("data-idle", "true"); }, 3200);
    }
    wake();
    el.addEventListener("pointermove", wake);
    el.addEventListener("focusin", wake);
    el.addEventListener("pointerdown", wake);
    return () => {
      clearTimeout(timer);
      el.removeAttribute("data-idle");
      el.removeEventListener("pointermove", wake);
      el.removeEventListener("focusin", wake);
      el.removeEventListener("pointerdown", wake);
    };
  }, [expanded, video.media.playing, shell]);

  useEffect(() => {
    function changed() {
      if (!document.fullscreenElement) dispatch("exit");
    }
    function escape(e) {
      if (e.key !== "Escape") return;
      dispatch("exit");
      dispatch("back");
    }
    document.addEventListener("fullscreenchange", changed);
    document.addEventListener("keydown", escape);
    return () => {
      clearTimeout(intent.current);
      document.removeEventListener("fullscreenchange", changed);
      document.removeEventListener("keydown", escape);
    };
  }, []);

  function fullscreen() {
    if (mode === "FULLSCREEN") {
      if (document.fullscreenElement) void document.exitFullscreen();
      else dispatch("exit");
    } else {
      dispatch("FULLSCREEN");
      // CSS theater mode also covers browsers rejecting container fullscreen.
      shell.current.requestFullscreen?.().catch(() => {});
    }
  }
  function close() {
    clearTimeout(intent.current);
    video.close();
    if (document.fullscreenElement === shell.current) void document.exitFullscreen();
    dispatch("close");
  }
  function hover(e) {
    if (paused || hoverUsed.current || e.pointerType !== "mouse" || !matchMedia("(hover:hover)").matches || mode !== "HERO_DEFAULT") return;
    clearTimeout(intent.current);
    if (e.target.closest("button,a,.lh-actions,.cinema-dock") || root.current.contains(document.activeElement)) return;
    intent.current = setTimeout(() => {
      if (host.current?.parentElement.dataset.status !== "ready") return;
      hoverUsed.current = true;
      dispatch("preview");
    }, 340);
  }
  function leave(e) {
    clearTimeout(intent.current);
    hoverUsed.current = false;
    if (e.pointerType === "mouse") dispatch("back");
  }

  return <div ref={root} className="cinema" data-mode={mode} onPointerOver={hover} onPointerLeave={leave}>
    <section ref={heroSlot} className="cinema-hero lh-screen" aria-labelledby="lh-hero-title">
      <div className="cinema-underlay">
        <HeroFilm enabled={background} paused={paused} onToggle={() => setPaused(value => !value)} />
        {background && <button className="cinema-sound" onClick={video.status === "error" ? video.retry : () => expand(true)}
          disabled={video.status === "loading"}>
          {video.status === "error" ? "Thử lại Cinema" : video.ready ? <><Volume2 /> Mở âm thanh</> : "Đang tải Cinema…"}
        </button>}
      </div>
      <div className="lh-shell cinema-copy" inert={preview}>
        <p className="cinema-kicker">LET'S HEAR <i /> ENTER THE SOUND</p>
        <h1 id="lh-hero-title"><span>Lắng nghe</span><span>theo cách</span><span><em>của bạn.</em></span></h1>
        <p>Mỗi giai điệu, một thế giới. Khám phá những thanh âm dành riêng cho bạn.</p>
        <div className="lh-actions">
          <a className="lh-button lh-primary" href="#tracks">Khám phá âm nhạc <ArrowUpRight size={17} /></a>
          <button className="lh-button lh-outline" onClick={() => expand(false)}>
            <Play size={15} />{closed ? "Mở Cinema" : expanded ? "Đến Cinema" : "Xem cinematic"}
          </button>
        </div>
      </div>
    </section>
    <section className="cinema-section" data-open={expanded} inert={!expanded} aria-label={title}>
      <div><div ref={screen} className="cinema-slot">
        {mode === "FLOATING_PLAYER" && <button className="lh-button lh-outline" onClick={() => dispatch("expand")}><Expand size={18} /> Khôi phục Cinema</button>}
      </div></div>
    </section>
    <div ref={shell} className="cinema-player" inert={closed || background} role="group" aria-label={title}>
      {mode === "FLOATING_PLAYER" && <div className="cinema-grip" {...drag} title="Kéo để di chuyển"><GripHorizontal /></div>}
      <div className="cinema-video" data-status={video.status}>
        <div ref={host} className="cinema-host" />
        {!video.ready && <div className="cinema-status" role="status">
          {video.status === "loading" ? <span>Đang tải Cinema…</span> : <>
            <span>Không thể phát video tại đây.</span>
            <button onClick={video.retry}>Thử lại</button>
            <a href={"https://www.youtube.com/watch?v=" + videoId} target="_blank" rel="noreferrer">Xem trên YouTube ↗</a>
          </>}
        </div>}
      </div>
      {video.ready ? <Dock video={video} mode={mode} dispatch={dispatch} fullscreen={fullscreen} close={close} expand={expand} /> :
        <div className="cinema-dock">
          {preview && <button onClick={() => dispatch("back")}>Quay lại</button>}
          <Control label="Đóng Cinema" onClick={close}><X /></Control>
        </div>}
    </div>
  </div>;
}
