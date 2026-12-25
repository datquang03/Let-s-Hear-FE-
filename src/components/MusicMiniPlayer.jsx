import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Link, useMatch } from "react-router-dom";
import { ArrowUpRight, Radio } from "lucide-react";
import { Flip } from "gsap/Flip";
import { ChevronUp, Disc3, ListMusic, Maximize2, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, X } from "lucide-react";
import { useMusicPlayer } from "../contexts/musicPlayerContext";
import { MusicVolume } from "./MusicControls";
import FavoriteSongButton from "./FavoriteSongButton";
import { createStudioMeter } from "./studio/studioMeter";
import StudioPlayer from "./studio/StudioPlayer";
import usePlayerArt from "./studio/usePlayerArt";
import PlayerSurface from "./studio/PlayerSurface";
import StudioTimeline from "./studio/StudioTimeline";
import "./dynamic-player.css";

gsap.registerPlugin(Flip);
const animated = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
const parts = node => node.querySelectorAll("[data-studio-flip-id]");

function RoomReturn({ listening }) {
  const inRoom = useMatch("/rooms");
  const { room, synced } = listening;
  if (!room || inRoom) return null;
  const name = room.name || "Phòng · " + room._id.slice(-6);
  return <Link className="mini-room-return" to="/rooms" data-synced={synced}
    title={name} aria-label={`Quay về phòng ${name} · ${synced ? "Live" : "Mất kết nối"}`}>
    <strong><Radio size={15} aria-hidden="true"/>{synced ? "LIVE" : "OFFLINE"}</strong>
    <span>{name}</span>
    <b>Về phòng <ArrowUpRight size={15} aria-hidden="true"/></b>
  </Link>;
}

function MiniPlayerBar({ barRef, expand, open, art, gesture, hidden }) {
  const player = useMusicPlayer();
  const { song, playing, error } = player;
  const cover = art.layers.at(-1);
  return <aside ref={barRef} className="music-mini" aria-label="Trình phát nhạc thu nhỏ"
    data-playing={playing} data-covered={hidden} style={art.colors} {...gesture}>
    <PlayerSurface art={art}/>
    {!hidden && <RoomReturn listening={player.listening}/>}
    <button type="button" className="mini-track" ref={expand} onClick={() => open("sheet")}
      aria-haspopup="dialog" aria-label={"Mở rộng trình phát · " + song.title + " · " + song.artist}>
      <span className="mini-cover" data-flip-id="studio-art" data-studio-flip-id="art">
        <Disc3 size={24}/>
        {cover && <img key={cover} src={cover} alt="" style={{"--dir":art.direction}}/>}
        <span className="mini-eq" aria-hidden="true"><i/><i/><i/><i/></span>
      </span>
      <span className="mini-copy" data-flip-id="studio-title" data-studio-flip-id="title">
        <strong key={song._id}>{song.title}</strong>
        <small>{song.artistDetails?.name || song.artist}</small>
      </span>
      <ChevronUp size={16}/>
    </button>
    <div className="mini-main">
      <FavoriteSongButton key={song._id} song={song}/>
      <button className="mini-extra" aria-label="Phát ngẫu nhiên" aria-pressed={player.shuffle} disabled={!!player.listening.room} onClick={player.toggleShuffle}><Shuffle size={18}/></button>
      <button className="mini-extra" disabled={!player.hasPrevious} aria-label="Bài trước" onClick={() => player.skip(-1)}><SkipBack size={19} fill="currentColor"/></button>
      <button className="mini-play" disabled={player.roomLocked && !player.canJoinAudio} aria-label={playing ? "Tạm dừng" : "Phát bài hát"} onClick={player.toggle}><span aria-hidden="true" className="studio-play-glyph"/></button>
      <button disabled={!player.hasNext} aria-label="Bài tiếp theo" onClick={() => player.skip(1)}><SkipForward size={19} fill="currentColor"/></button>
      <button className="mini-extra" aria-label={player.repeatMode === "ALL" ? "Lặp toàn bộ" : player.repeatMode === "ONE" ? "Lặp một bài" : "Tắt lặp"} aria-pressed={player.repeat} disabled={!!player.listening.room} onClick={player.toggleRepeat}>{player.repeatMode === "ONE" ? <Repeat1 size={19}/> : <Repeat size={19}/>}</button>
    </div>
    <div className="mini-tools">
      <MusicVolume/>
      <button aria-label="Hàng đợi" onClick={() => open("sheet","queue")}><ListMusic size={20}/></button>
      <button aria-label="Mở trình phát toàn màn hình" onClick={() => open("full")}><Maximize2 size={18}/></button>
      <button aria-label="Dừng và đóng trình phát" title="Dừng và đóng trình phát" onClick={player.close}><X size={19}/></button>
    </div>
    <StudioTimeline key={song._id} player={player} mini covered={hidden}/>
    {error && <p className="music-mini__error" role="alert">{error}</p>}
  </aside>;
}

function MiniStudioDock() {
  const player = useMusicPlayer();
  const { studioRef, getAudioElement, playing, song, queue } = player;
  const art = usePlayerArt(song, queue);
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
  const swipe = useRef(null);
  const [session, setSession] = useState(null);
  const getMeter = useCallback(() => {
    if (meter.current) return meter.current;
    let element = getAudioElement();
    let shared = createStudioMeter(element);
    let enabled = false;
    let last = -Infinity, sample;
    // The player swaps its two audio elements when a transition finishes.
    // Keep the public meter stable for an already open Studio session.
    function followPlayer() {
      const current = getAudioElement();
      if (!current || current === element) return;
      shared.dispose();
      element = current;
      shared = createStudioMeter(current);
      last = -Infinity;
      if (enabled) shared.activate();
    }
    // The page atmosphere and the dock can request the same analyser frame.
    meter.current = {
      activate() {
        followPlayer();
        enabled = true;
        shared.activate();
      },
      deactivate() {
        enabled = false;
        shared.deactivate();
        last = -Infinity;
      },
      dispose: () => shared.dispose(),
      read(dt, smoothing) {
        followPlayer();
        const now = performance.now();
        if (now - last >= 12) {
          last = now;
          sample = shared.read(dt, smoothing);
        }
        return sample;
      },
    };
    return meter.current;
  }, [getAudioElement]);

  useEffect(() => () => {
    animation.current?.kill();
    meter.current?.dispose();
    meter.current = null;
    if (document.fullscreenElement?.classList.contains("immersive-studio")) void document.exitFullscreen().catch(() => {});
  }, []);

  useEffect(() => {
    const node = session ? shell.current : bar.current;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame, last = 0;
    const shared = getMeter();
    function draw(now) {
      if (now - last >= 33) {
        const signal = shared.read(Math.min(.07,(now-last)/1000));
        last = now;
        node.dataset.signal = String(signal.available);
        node.style.setProperty("--pulse", signal.available ? signal.bass.toFixed(3) : "0");
        if (signal.available) {
          node.style.setProperty("--mid",signal.mid.toFixed(3));
          node.style.setProperty("--high",signal.treble.toFixed(3));
        }
      }
      frame = requestAnimationFrame(draw);
    }
    function sync() {
      cancelAnimationFrame(frame);
      document.body.toggleAttribute("data-player-hidden",document.hidden);
      if (session?.mode === "full") return;
      if (playing && !document.hidden && !reduced.matches) {
        // Avoid downloading a second copy just to animate the miniature on browsers without capture.
        const audio = getAudioElement();
        if (audio.captureStream || audio.mozCaptureStream) shared.activate();
        frame = requestAnimationFrame(draw);
      } else {
        node.dataset.signal = "false";
        node.style.removeProperty("--pulse");
        shared.deactivate();
      }
    }
    sync();
    document.addEventListener("visibilitychange",sync);
    reduced.addEventListener("change",sync);
    return () => {
      cancelAnimationFrame(frame);
      document.body.removeAttribute("data-player-hidden");
      document.removeEventListener("visibilitychange",sync);
      reduced.removeEventListener("change",sync);
    };
  }, [session, playing, getAudioElement, getMeter]);

  useLayoutEffect(() => {
    if (!session || !shell.current) return;
    collapse.current?.focus({ preventScroll: true });
    const state = entry.current;
    entry.current = null;
    if (!state || !animated()) return;
    const current = shell.current;
    const context = gsap.context(() => {
      animation.current = Flip.from(state, { targets:parts(current), duration:.52, ease:"power3.inOut", scale:true, nested:true });
      gsap.from(".studio-chrome, .studio-visual__modes, .studio-controls__transport > button, .studio-controls__extra", {
        opacity:0, y:10, duration:.28, delay:.16, stagger:.028, clearProps:"opacity,transform",
      });
    },current);
    return () => context.revert();
  }, [session]);

  useImperativeHandle(studioRef, () => ({
    openLyrics: () => open("full","lyrics"),
    getMeter() {
      const shared = getMeter();
      const audio = getAudioElement();
      // With native capture, the persistent dock owns the meter across route changes.
      if (audio.captureStream || audio.mozCaptureStream) return { ...shared, deactivate() {} };
      return shared;
    },
    dialog:dialog.current,
  }));

  function open(mode, panel = "") {
    if (closing.current || !getAudioElement()) return;
    animation.current?.progress(1);
    if (animated()) entry.current = Flip.getState(parts(shell.current || bar.current), {props:"borderRadius"});
    if (!dialog.current.open) dialog.current.showModal();
    const shared = getMeter();
    if (mode === "full" && animated()) shared.activate();
    setSession({ mode, panel, meter:shared });
  }

  function finishClose() {
    dialog.current?.close();
  }

  function dismiss(event) {
    const link = event?.currentTarget?.tagName === "A";
    if (link && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
    if (closing.current || !dialog.current?.open) return;
    if (document.fullscreenElement === shell.current) {
      void document.exitFullscreen().catch(() => {});
      finishClose();
      return;
    }
    if (!animated() || link || !shell.current) return finishClose();
    closing.current = true;
    animation.current?.progress(1);
    const miniature = Flip.getState(parts(bar.current), {props:"borderRadius"});
    const node = shell.current;
    gsap.to(node.querySelectorAll(".studio-chrome,.studio-controls__transport,.studio-controls__extra,.studio-stage canvas,.studio-visual__modes,.studio-lyrics-pane,.studio-now__art,.sheet-volume,.studio-now .favorite-song-control"), {opacity:0,duration:.16});
    animation.current = Flip.to(miniature, {
      targets:parts(node), duration:.4, scale:true, nested:true, ease:"power2.inOut", onComplete:finishClose,
    });
  }

  const gesture = {
    onTouchStart(event) {
      swipe.current = null;
      if (event.touches.length !== 1 || event.target.closest("input,.music-volume,.studio-drawer,.studio-lyrics,.studio-timeline")) return;
      if (session && !event.target.closest(".studio-chrome,.sheet-art,.studio-stage")) return;
      const point = event.touches[0];
      swipe.current = {x:point.clientX,y:point.clientY};
    },
    onTouchCancel() { swipe.current = null; },
    onTouchEnd(event) {
      const start = swipe.current;
      swipe.current = null;
      if (!start || !event.changedTouches.length) return;
      const point = event.changedTouches[0];
      const distance = (point.clientY - start.y) * (session ? 1 : -1);
      if (distance < 52 || distance < Math.abs(point.clientX - start.x)*1.4) return;
      if (session) dismiss();
      else open("sheet");
    },
  };

  return <>
    <MiniPlayerBar barRef={bar} expand={expand} open={open} art={art} gesture={gesture} hidden={!!session}/>
    <dialog className="music-full studio-dialog" ref={dialog} data-sheet={session?.mode === "sheet"}
      aria-label={session?.mode === "sheet" ? "Trình phát mở rộng" : "Listening Studio"} {...gesture}
      onClick={event => { if (event.target === dialog.current) dismiss(); }}
      onCancel={event => {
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
        expand.current?.focus({preventScroll:true});
      }}>
      {session && <StudioPlayer key={session.mode} art={art} sheet={session.mode === "sheet"}
        onFull={panel => open("full",panel)} initialQueue={session.panel === "queue"}
        meter={session.meter} initialLyrics={session.panel === "lyrics"} dismiss={dismiss}
        shellRef={shell} collapseRef={collapse} drawerCloseRef={closeDrawer}/>}
    </dialog>
  </>;
}

export default function MusicMiniPlayer() {
  const { song, listening } = useMusicPlayer();
  return song ? <MiniStudioDock/> : <RoomReturn listening={listening}/>;
}
