import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowUpRight,
  Disc3,
  Heart,
  ListMusic,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import heroImage from "../../assets/home-listener.jpg";
import heroVideo from "../../assets/hero-loop.mp4";
import songApi from "../../services/songApi";
import useSongRequest from "../songs/useSongRequest";
import HomeDiscovery from "./HomeDiscovery";
import { DiscoveryTrackSlider } from "./DiscoveryMusic";
import HomeFeatures from "./HomeFeatures";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import "./homepage.css";

gsap.registerPlugin(ScrollTrigger);

function formatPlayerTime(seconds) {
  const safeSeconds = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${Math.floor(safeSeconds / 60)}:${String(safeSeconds % 60).padStart(2, "0")}`;
}

function CinematicHeroPlayer() {
  const heroRef = useRef(null);
  const frameRef = useRef(null);
  const videoRef = useRef(null);
  const musicPlayer = useMusicPlayer();
  const pausedByUserRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [volume, setVolume] = useState(.65);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [immersive, setImmersive] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    const hero = heroRef.current;
    const frame = frameRef.current;
    if (!video || !hero || !frame) return undefined;

    const context = gsap.context(() => {
      const timeline = gsap.timeline({ defaults: { ease: "power3.out" } });
      timeline
        .from(".lh-hero-eyebrow", { y: 14, opacity: 0, duration: .45 })
        .from(".lh-hero h1 > span", { yPercent: 105, opacity: 0, duration: .7, stagger: .08 }, "-=.25")
        .from(".lh-hero-description", { y: 16, duration: .45 }, "-=.38")
        .from(".lh-actions", { y: 10, duration: .45 }, "-=.3")
        .fromTo(frame, { clipPath: "inset(0 100% 0 0)", scale: 1.08 }, { clipPath: "inset(0 0 0 0)", scale: 1, duration: 1.05, ease: "expo.out" }, "-=.72")
        .from(".lh-video-controls", { y: 18, opacity: 0, duration: .45 }, "-=.28");

      ScrollTrigger.create({
        trigger: hero,
        start: "top top",
        end: "bottom top",
        scrub: 1,
        onUpdate: ({ progress }) => {
          gsap.set(".lh-hero-editorial", { y: progress * -38, opacity: 1 - progress * .72 });
          gsap.set(frame, { y: progress * 18, scale: 1 - progress * .035 });
        },
      });

      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) {
          if (!video.paused) video.pause();
        } else if (!pausedByUserRef.current && document.visibilityState === "visible") {
          video.play().catch(() => setPlaying(false));
        }
      }, { threshold: .18 });
      observer.observe(hero);
      hero.__lhHeroObserver = observer;
    }, hero);

    const onFullscreenChange = () => setFullscreen(document.fullscreenElement === frame);
    const onVisibility = () => {
      if (document.hidden && !video.paused) video.pause();
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("visibilitychange", onVisibility);

    video.muted = true;
    video.play().catch(() => setPlaying(false));

    return () => {
      context.revert();
      hero.__lhHeroObserver?.disconnect();
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useEffect(() => {
    if (!immersive) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") toggleImmersive();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [immersive]);

  function enterHovered(nextHovered) {
    if (immersive || window.matchMedia("(pointer: coarse)").matches) return;
    setHovered(nextHovered);
  }

  async function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      pausedByUserRef.current = false;
      if (musicPlayer?.playing) musicPlayer.toggle();
      await video.play().catch(() => {});
    } else {
      pausedByUserRef.current = true;
      video.pause();
    }
  }

  function toggleMute() {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !video.muted;
    if (!nextMuted) {
      video.volume = volume || .65;
      if (musicPlayer?.playing) musicPlayer.toggle();
    }
    video.muted = nextMuted;
    setMuted(nextMuted);
  }

  function changeVolume(event) {
    const nextVolume = Number(event.currentTarget.value);
    const video = videoRef.current;
    if (!video) return;
    video.volume = nextVolume;
    video.muted = nextVolume === 0;
    setVolume(nextVolume);
    setMuted(nextVolume === 0);
  }

  function seek(event) {
    const next = Number(event.currentTarget.value);
    if (videoRef.current) videoRef.current.currentTime = next;
    setPosition(next);
  }

  function replay() {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    pausedByUserRef.current = false;
    video.play().catch(() => {});
  }

  async function toggleFullscreen() {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await frameRef.current?.requestFullscreen?.();
  }

  function toggleImmersive() {
    const frame = frameRef.current;
    if (!frame) return;
    setImmersive((current) => {
      const next = !current;
      requestAnimationFrame(() => {
        gsap.killTweensOf(frame);
        gsap.fromTo(frame,
          { scale: next ? .96 : 1.04, borderRadius: next ? 22 : 0 },
          { scale: 1, borderRadius: next ? 0 : 22, duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : .82, ease: "power3.inOut", clearProps: "transform" },
        );
      });
      return next;
    });
  }

  function handlePointerMove(event) {
    if (immersive || window.matchMedia("(pointer: coarse)").matches) return;
    const bounds = frameRef.current.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - .5;
    const y = (event.clientY - bounds.top) / bounds.height - .5;
    frameRef.current.style.setProperty("--lh-video-x", `${x * 8}px`);
    frameRef.current.style.setProperty("--lh-video-y", `${y * 6}px`);
  }

  const progress = duration ? position / duration * 100 : 0;

  return (
    <section
      ref={heroRef}
      className={`lh-screen lh-hero${hovered ? " is-hovered" : ""}${immersive ? " is-immersive" : ""}`}
      aria-labelledby="lh-hero-title"
    >
      <div className="lh-hero-editorial">
        <p className="lh-hero-eyebrow"><span>ENTER THE SOUND</span><b>001</b></p>
        <h1 id="lh-hero-title">
          <span>Lắng nghe</span>
          <span>theo cách</span>
          <span><em>của bạn.</em></span>
        </h1>
        <p className="lh-hero-description">
          Mỗi giai điệu, một thế giới. Khám phá những thanh âm dành riêng cho bạn.
        </p>
        <div className="lh-actions">
          <a className="lh-button lh-primary" href="#tracks">
            Khám phá âm nhạc <ArrowUpRight size={17} aria-hidden="true" />
          </a>
        </div>
      </div>

      <div
        ref={frameRef}
        className="lh-video-frame"
        onMouseEnter={() => enterHovered(true)}
        onMouseLeave={() => enterHovered(false)}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => {
          frameRef.current?.style.setProperty("--lh-video-x", "0px");
          frameRef.current?.style.setProperty("--lh-video-y", "0px");
        }}
      >
        <video
          ref={videoRef}
          className="lh-hero-video"
          src={heroVideo}
          poster={heroImage}
          muted
          loop
          playsInline
          preload="metadata"
          autoPlay
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
          onDurationChange={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
          onVolumeChange={(event) => setMuted(event.currentTarget.muted)}
          onError={() => setPlaying(false)}
        />
        <div className="lh-video-vignette" aria-hidden="true" />

        {immersive && (
          <button className="lh-video-close" type="button" onClick={toggleImmersive}>
            <X size={18} aria-hidden="true" /> Minimize
          </button>
        )}

        <div className="lh-video-title">
          <span>ENTER THE SOUND</span>
          <strong>Let’s Hear — 001</strong>
        </div>

        <div className="lh-video-controls" role="group" aria-label="Trình phát video">
          <button className="lh-video-control lh-video-play" type="button" onClick={togglePlay} aria-label={playing ? "Tạm dừng video" : "Phát video"}>
            {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
          </button>
          <input
            className="lh-video-progress"
            type="range"
            min="0"
            max={duration || 0}
            step=".01"
            value={position}
            onChange={seek}
            aria-label="Tiến trình video"
            style={{ "--lh-progress": `${progress}%` }}
          />
          <span className="lh-video-time">{formatPlayerTime(position)} / {formatPlayerTime(duration)}</span>
          <button className="lh-video-control" type="button" onClick={toggleMute} aria-label={muted ? "Bật âm thanh video" : "Tắt âm thanh video"}>
            {muted ? <VolumeX size={17} /> : volume > .5 ? <Volume2 size={17} /> : <Volume1 size={17} />}
          </button>
          <input className="lh-video-volume" type="range" min="0" max="1" step=".05" value={muted ? 0 : volume} onChange={changeVolume} aria-label="Âm lượng video" />
          <button className="lh-video-control" type="button" onClick={replay} aria-label="Phát lại video">
            <RotateCcw size={17} />
          </button>
          <button className="lh-video-control" type="button" onClick={toggleImmersive} aria-label={immersive ? "Thu nhỏ video" : "Mở video toàn màn hình"}>
            {immersive ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
          <button className="lh-video-control" type="button" onClick={toggleFullscreen} aria-label={fullscreen ? "Thoát chế độ toàn màn hình" : "Toàn màn hình"}>
            {fullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
        </div>
      </div>
    </section>
  );
}

const SONG_LIMIT = 12;
const requestRecent = (signal) =>
  songApi.getAllSongs({ page: 1, limit: SONG_LIMIT }, { signal });

export default function Homepage() {
  const recent = useSongRequest(requestRecent);
  const songs = recent.response?.data ?? [];

  return (
    <div className="lh-home">
      <div className="lh-scroll-progress" aria-hidden="true" />
      <main>
        <CinematicHeroPlayer />
        <nav className="lh-shortcuts" aria-label="Khám phá Let’s Hear">
          <div className="lh-shell lh-shortcuts-inner">
            <Link to="/songs">
              <ListMusic size={21} aria-hidden="true" />
              <span>Thư viện bài hát<small>Tìm bản nhạc bạn muốn nghe.</small></span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
            <Link to="/albums">
              <Disc3 size={21} aria-hidden="true" />
              <span>Album<small>Nghe trọn một câu chuyện.</small></span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
            <Link to="/favorites">
              <Heart size={21} aria-hidden="true" />
              <span>Nhạc đã thích<small>Nghe lại bài bạn đã lưu.</small></span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </nav>

        <HomeDiscovery songs={songs} result={recent}>
          {songs.length ? <DiscoveryTrackSlider songs={songs} label="Bài hát mới" /> : <p className="lh-track-state">Thư viện chưa có bài hát.</p>}
        </HomeDiscovery>
        <HomeFeatures />
      </main>

      <footer className="lh-footer">
        <div className="lh-shell lh-footer-inner">
          <Link className="lh-footer-brand" to="/">
            <Disc3 size={23} aria-hidden="true" /> Let’s Hear
          </Link>
          <nav aria-label="Liên kết cuối trang">
            <Link to="/songs">Bài hát</Link>
            <Link to="/albums">Album</Link>
            <Link to="/search">Tìm kiếm</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
