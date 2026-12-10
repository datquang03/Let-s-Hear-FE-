import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, Disc3, History, Maximize2, X } from "lucide-react";
import { useMusicPlayer } from "../contexts/musicPlayerContext";
import { getMediaUrl } from "../utils/mediaUrl";
import { formatPlaybackTime } from "../utils/formatPlaybackTime";
import { MusicSeek, MusicTransport, MusicVolume } from "./MusicControls";
import ListeningHistory from "./ListeningHistory";
import FavoriteSongButton from "./FavoriteSongButton";

function MiniPlayerBar({ children, embedded = false, onNavigate }) {
  const { song, position, duration, error, toggle, skip } = useMusicPlayer();
  const cover = getMediaUrl(song.coverImage);

  return (
    <aside className={`music-mini${embedded ? " music-mini--embedded" : ""}`} aria-label="Trình phát nhạc thu nhỏ">
      <div className="music-mini__song">
        <div className="music-mini__art" aria-hidden="true">
          <Disc3 size={24} />
          {cover && <img key={cover} src={cover} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
        </div>
        <div className="music-mini__metadata">
          <Link to={`/songs/${encodeURIComponent(song._id)}`} onClick={onNavigate}>{song.title}</Link>
          <p>{song.artist}</p>
        </div>
      </div>
      <MusicTransport onPlay={toggle} onSkip={skip} />
      <div className="music-mini__progress">
        <span>{formatPlaybackTime(position)}</span>
        <MusicSeek />
        <span>{duration ? formatPlaybackTime(duration) : song.duration}</span>
      </div>
      <div className="music-mini__actions">
        <MusicVolume />
        <FavoriteSongButton key={song._id} song={song} onNavigate={onNavigate} />
        {children}
      </div>
      {error && <p className="music-mini__error" role="alert">{error}</p>}
    </aside>
  );
}

export default function MusicMiniPlayer() {
  const { song, position, duration, error, toggle, skip, close } = useMusicPlayer();
  const fullscreenRef = useRef(null);
  const expandRef = useRef(null);
  const collapseRef = useRef(null);
  const drag = useRef(null);
  const dismissAnimation = useRef(null);
  const [view, setView] = useState("playing");
  const hasSong = Boolean(song);

  useEffect(() => () => {
    drag.current = null;
    dismissAnimation.current?.cancel();
    dismissAnimation.current = null;
  }, [hasSong]);

  if (!song) return null;
  const cover = getMediaUrl(song.coverImage);
  const songUrl = `/songs/${encodeURIComponent(song._id)}`;
  const endTime = duration ? formatPlaybackTime(duration) : song.duration;

  function dismissFullscreen() {
    fullscreenRef.current?.close();
  }

  function startDrag(event) {
    if (drag.current || dismissAnimation.current || !event.isPrimary || event.button !== 0 ||
      !event.target.closest("[data-player-drag]") || event.target.closest("button")) return;

    drag.current = { id: event.pointerId, y: event.clientY, x: event.clientX };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event) {
    const start = drag.current;
    if (start?.id !== event.pointerId) return;
    const distance = Math.max(0, event.clientY - start.y);
    if (distance > Math.abs(event.clientX - start.x)) {
      fullscreenRef.current.style.transform = `translateY(${distance}px)`;
    } else {
      fullscreenRef.current.style.transform = "";
    }
  }

  function finishDrag(event) {
    const start = drag.current;
    if (start?.id !== event.pointerId) return;
    drag.current = null;

    const panel = fullscreenRef.current;
    const distance = event.clientY - start.y;
    const horizontal = event.clientX - start.x;
    const released = event.type === "pointerup";
    if (released && Math.abs(horizontal) >= 65 && Math.abs(horizontal) > Math.abs(distance)) {
      setView(horizontal < 0 ? "history" : "playing");
    }
    const dismiss = released && distance >= 80 && distance > Math.abs(horizontal);
    if (!dismiss && !panel.style.transform) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !panel.animate) {
      panel.style.transform = "";
      if (dismiss) dismissFullscreen();
      return;
    }

    const offset = panel.style.transform || "none";
    panel.style.transform = "";
    const animation = panel.animate(
      [{ transform: offset }, { transform: dismiss ? "translateY(100%)" : "none" }],
      { duration: dismiss ? 210 : 170, easing: "ease-out", fill: "forwards" },
    );
    dismissAnimation.current = animation;
    animation.onfinish = () => {
      if (dismiss && panel.open) panel.close();
      animation.cancel();
      if (dismissAnimation.current === animation) dismissAnimation.current = null;
    };
  }

  return (
    <>
      <MiniPlayerBar>
          <button
            ref={expandRef}
            className="music-mini__close"
            type="button"
            aria-label="Mở trình phát toàn màn hình"
            title="Mở trình phát toàn màn hình"
            aria-haspopup="dialog"
            onClick={() => {
              setView("playing");
              fullscreenRef.current.showModal();
              collapseRef.current.focus();
            }}
          ><Maximize2 size={18} aria-hidden="true" /></button>
          <button className="music-mini__close" type="button" onClick={close} aria-label="Đóng trình phát" title="Đóng trình phát"><X size={20} /></button>
      </MiniPlayerBar>
      <dialog
        ref={fullscreenRef}
        className="music-full"
        aria-label="Trình phát toàn màn hình"
        onClose={(event) => {
          drag.current = null;
          dismissAnimation.current?.cancel();
          dismissAnimation.current = null;
          event.currentTarget.style.transform = "";
          setView("playing");
          expandRef.current?.focus();
        }}
      >
        <div
          className={`music-full__content${view === "history" ? " music-full__content--history" : ""}`}
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onLostPointerCapture={finishDrag}
        >
          <header className="music-full__header" data-player-drag>
            <span className="music-full__handle" aria-hidden="true" />
            <button ref={collapseRef} type="button" onClick={dismissFullscreen} aria-label="Thu nhỏ trình phát" title="Thu nhỏ trình phát (Esc)">
              <ChevronDown size={24} aria-hidden="true" />
            </button>
            <div className="music-full__views" role="group" aria-label="Màn hình trình phát">
              <button type="button" aria-pressed={view === "playing"} onClick={() => setView("playing")}>Đang phát</button>
              <button type="button" aria-pressed={view === "history"} onClick={() => setView("history")}>
                <History size={16} aria-hidden="true" /> Lịch sử
              </button>
            </div>
          </header>

          {view === "history" ? (
            <>
              <div className="music-full__history">
                <ListeningHistory onNavigate={dismissFullscreen} />
              </div>
              <MiniPlayerBar embedded onNavigate={dismissFullscreen}>
                <button type="button" className="music-mini__close" aria-label="Về màn hình đang phát" title="Về màn hình đang phát" onClick={() => setView("playing")}>
                  <Maximize2 size={18} aria-hidden="true" />
                </button>
              </MiniPlayerBar>
            </>
          ) : (
            <>
              <div className="music-mini__art music-full__art" aria-hidden="true" data-player-drag>
                <Disc3 size={80} strokeWidth={1} />
                {cover && <img key={cover} src={cover} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
              </div>

              <div className="music-full__controls">
                <div className="music-full__song">
                  <div className="music-mini__metadata music-full__metadata">
                    <Link to={songUrl} onClick={dismissFullscreen}>{song.title}</Link>
                    <p>{song.artist}</p>
                  </div>
                  <FavoriteSongButton key={song._id} song={song} onNavigate={dismissFullscreen} />
                </div>
                <div className="music-full__progress">
                  <MusicSeek />
                  <div><span>{formatPlaybackTime(position)}</span><span>{endTime}</span></div>
                </div>
                <div className="music-full__transport">
                  <MusicTransport onPlay={toggle} onSkip={skip} repeatFirst />
                  <MusicVolume />
                </div>
                {error && <p className="music-mini__error" role="alert">{error}</p>}
              </div>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
