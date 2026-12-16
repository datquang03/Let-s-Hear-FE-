import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { Disc3, Maximize2, X } from "lucide-react";
import { useMusicPlayer } from "../contexts/musicPlayerContext";
import { getMediaUrl } from "../utils/mediaUrl";
import { formatPlaybackTime } from "../utils/formatPlaybackTime";
import { MusicSeek, MusicTransport, MusicVolume } from "./MusicControls";
import FavoriteSongButton from "./FavoriteSongButton";
import { createStudioMeter } from "./studio/studioMeter";
import StudioPlayer from "./studio/StudioPlayer";

gsap.registerPlugin(Flip);
const animated = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;

function MiniPlayerBar({ children, barRef }) {
  const { song, position, duration, error, toggle, skip } = useMusicPlayer();
  const cover = getMediaUrl(song.coverImage);

  return (
    <aside ref={barRef} className="music-mini" aria-label="Trình phát nhạc thu nhỏ">
      <div className="music-mini__song">
        <div className="music-mini__art" aria-hidden="true" data-flip-id="studio-art" data-studio-flip-id="art">
          <Disc3 size={24} />
          {cover && <img key={cover} src={cover} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
        </div>
        <div className="music-mini__metadata" data-flip-id="studio-title" data-studio-flip-id="title">
          <Link to={`/songs/${encodeURIComponent(song._id)}`}>{song.title}</Link>
          <p>{song.artist}</p>
        </div>
      </div>
      <MusicTransport onPlay={toggle} onSkip={skip} />
      <div className="music-mini__progress" data-flip-id="studio-controls" data-studio-flip-id="controls">
        <span>{formatPlaybackTime(position)}</span>
        <MusicSeek />
        <span>{duration ? formatPlaybackTime(duration) : song.duration}</span>
      </div>
      <div className="music-mini__actions">
        <MusicVolume />
        <FavoriteSongButton key={song._id} song={song} />
        {children}
      </div>
      {error && <p className="music-mini__error" role="alert">{error}</p>}
    </aside>
  );
}

function MiniStudioDock({ close, getAudioElement }) {
  const { studioRef } = useMusicPlayer();
  const dialog = useRef(null);
  const shell = useRef(null);
  const bar = useRef(null);
  const expand = useRef(null);
  const collapse = useRef(null);
  const closeDrawer = useRef(null);
  const meter = useRef(null);
  const entry = useRef(null);
  const animation = useRef(null);
  const closing = useRef(false);
  const [session, setSession] = useState(null);

  useEffect(() => () => {
    animation.current?.kill();
    meter.current?.dispose();
    meter.current = null;
    if (document.fullscreenElement?.classList.contains("immersive-studio")) void document.exitFullscreen().catch(() => {});
  }, []);

  useLayoutEffect(() => {
    if (!session || !shell.current) return;
    collapse.current?.focus({ preventScroll: true });
    if (!entry.current || !animated()) return;
    const current = shell.current;
    const animationContext = gsap.context(() => {
      const parts = current.querySelectorAll("[data-studio-flip-id]");
      animation.current = Flip.from(entry.current, { targets: parts, duration: .69, ease: "power3.inOut", scale: true, nested: true });
      gsap.fromTo(".studio-chrome, .studio-visual__modes, .studio-stage canvas", { opacity: 0 }, { opacity: 1, duration: .58, delay: .19, clearProps: "opacity" });
    }, current);
    entry.current = null;
    return () => animationContext.revert();
  }, [session]);

  function getMeter() {
    return meter.current ??= createStudioMeter(getAudioElement());
  }

  useImperativeHandle(studioRef, () => ({
    openLyrics: () => openStudio(true),
    getMeter,
    dialog: dialog.current,
  }));

  function openStudio(lyrics = false) {
    if (dialog.current.open) return;
    const element = getAudioElement();
    if (!element) return;
    const shared = getMeter();
    if (animated()) meter.current.activate();
    if (animated()) entry.current = Flip.getState(bar.current.querySelectorAll("[data-studio-flip-id]"));
    dialog.current.showModal();
    setSession({ meter: shared, lyrics });
  }

  function finishClose() {
    dialog.current?.close();
  }

  function dismiss(event) {
    if (event?.currentTarget?.tagName === "A" && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
    if (closing.current || !dialog.current?.open) return;
    if (shell.current && document.fullscreenElement === shell.current) {
      void document.exitFullscreen().catch(() => {});
      finishClose();
      return;
    }
    if (!animated() || event?.currentTarget?.tagName === "A" || !shell.current) {
      finishClose();
      return;
    }
    closing.current = true;
    animation.current?.progress(1);
    const miniature = Flip.getState(bar.current.querySelectorAll("[data-studio-flip-id]"));
    animation.current = Flip.to(miniature, {
      targets: shell.current.querySelectorAll("[data-studio-flip-id]"), duration: .45, scale: true, nested: true, ease: "power2.inOut",
      onComplete: finishClose,
    });
  }

  return <>
    <MiniPlayerBar barRef={bar}>
      <button ref={expand} className="music-mini__close" type="button"
        aria-label="Mở trình phát toàn màn hình" title="Mở trình phát toàn màn hình"
        aria-haspopup="dialog" onClick={() => openStudio()}><Maximize2 size={18} aria-hidden="true" /></button>
      <button className="music-mini__close" type="button" onClick={close} aria-label="Đóng trình phát" title="Đóng trình phát"><X size={20} /></button>
    </MiniPlayerBar>
    <dialog className="music-full studio-dialog" ref={dialog} aria-label="Phòng nghe Immersive Sound Studio"
      onCancel={(event) => {
        event.preventDefault();
        if (closeDrawer.current) closeDrawer.current();
        else dismiss();
      }}
      onClose={() => {
        closing.current = false;
        animation.current?.kill();
        animation.current = null;
        meter.current?.deactivate();
        setSession(null);
        expand.current?.focus({ preventScroll: true });
      }}>
      {session && <StudioPlayer meter={session.meter} initialLyrics={session.lyrics} dismiss={dismiss} shellRef={shell} collapseRef={collapse} drawerCloseRef={closeDrawer} />}
    </dialog>
  </>;
}

export default function MusicMiniPlayer() {
  const { song, close, getAudioElement } = useMusicPlayer();
  return song ? <MiniStudioDock close={close} getAudioElement={getAudioElement} /> : null;
}
