import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import AlbumCover from "../../components/AlbumCover";
import FavoriteSongButton from "../../components/FavoriteSongButton";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import { getMediaUrl } from "../../utils/mediaUrl";
import { PlayControl } from "./DiscoveryMusic";
import "./sound-gallery.css";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const discoveryStart = .29;
const discoveryEnd = .72;
const easePhase = gsap.parseEase("sine.inOut");
const palette = ["#805895", "#a66551", "#4f748f", "#8a546e", "#507f79"];

function useArtworkColor(url, fallback) {
  const [sample, setSample] = useState(null);
  useLayoutEffect(() => {
    if (!url) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 8;
        const context = canvas.getContext("2d");
        context.drawImage(img, 0, 0, 8, 8);
        const pixels = context.getImageData(0, 0, 8, 8).data;
        const sum = [0, 0, 0];
        let weight = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          const channels = pixels.subarray(i, i + 3);
          const saturation = (Math.max(...channels) - Math.min(...channels)) / 255;
          const factor = saturation * pixels[i + 3] / 255;
          channels.forEach((channel, index) => { sum[index] += channel * factor; });
          weight += factor;
        }
        if (weight > 1) setSample({ url, color: `rgb(${sum.map(value => Math.round(value / weight * .62 + 38)).join(" ")})` });
      } catch {
        // Some artwork servers disallow canvas sampling.
      }
    };
    img.src = url;
    return () => { img.onload = null; };
  }, [url]);
  return sample && sample.url === url ? sample.color : fallback;
}

export default function SoundGallery({ songs, children }) {
  const root = useRef(null);
  const stage = useRef(null);
  const trigger = useRef(null);
  const trackButtons = useRef(new Map());
  const position = useRef({ value: 0 });
  const scroll = useRef({ phase: discoveryStart });
  const motionTween = useRef(null);
  const gesture = useRef(null);
  const suppressClick = useRef(false);
  const focusMode = useRef(false);
  const closeButton = useRef(null);
  const [index, setIndex] = useState(0);
  const [focused, setFocused] = useState(false);
  const player = useMusicPlayer();
  const last = Math.max(0, songs.length - 1);
  const current = Math.min(index, last);
  const song = songs[current];
  const url = getMediaUrl(song?.coverImage);
  const color = useArtworkColor(url, palette[current % palette.length]);
  const paintRef = useRef(null);

  useLayoutEffect(() => {
    function paint() {
      const phase = scroll.current.phase;
      const assembly = gsap.utils.clamp(0, 1, phase / discoveryStart);
      const departure = easePhase(gsap.utils.clamp(0, 1, (phase - discoveryEnd) / (1 - discoveryEnd)));
      const scatter = 1 - easePhase(assembly);
      root.current.style.setProperty("--gallery-drift", `${scatter * 10 - departure * 18}px`);
      root.current.style.setProperty("--gallery-copy-opacity", 1 - .13 * scatter - .3 * departure);
      root.current.style.setProperty("--gallery-art-opacity", 1 - .78 * departure);
      root.current.style.setProperty("--gallery-light", 1 - .84 * departure - .22 * scatter);
      for (const [item, button] of trackButtons.current) {
        const offset = item - position.current.value;
        const depth = Math.abs(offset);
        const variation = item % 2 ? -1 : 1;
        const exitSide = Math.sign(offset) || variation;
        button.style.setProperty("--x", offset * (1 + scatter * .2) + exitSide * departure * .75);
        button.style.setProperty("--y", depth * 5 + scatter * variation * (12 + item % 3 * 8) - departure * 36);
        button.style.setProperty("--z", -depth * 57 - scatter * (25 + item % 3 * 56) - departure * 220);
        button.style.setProperty("--rx", scatter * variation * 19 + departure * 8);
        button.style.setProperty("--ry", gsap.utils.clamp(-56, 56, -offset * 39) + scatter * variation * 22 + departure * exitSide * 17);
        button.style.setProperty("--rz", scatter * variation * (7 + item % 3 * 4) + departure * exitSide * 9);
        button.style.setProperty("--scale", Math.max(.64, 1 - depth * .12));
        button.style.setProperty("--shade", Math.max(.48, 1 - depth * .19));
        button.style.zIndex = String(100 - Math.round(depth * 10));
      }
    }
    paintRef.current = paint;
    paint();
  });

  useGSAP(() => {
    if (!songs.length) return;
    const media = gsap.matchMedia();
    media.add("(min-width: 900px) and (min-height: 720px) and (prefers-reduced-motion: no-preference)", () => {
      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: root.current,
          start: "top 72px",
          end: () => `+=${Math.min(1050, 420 + last * 64)}`,
          pin: true,
          scrub: .32,
          anticipatePin: 1,
        },
        onUpdate() {
          if (gesture.current?.dragging || focusMode.current) return;
          motionTween.current?.kill();
          const progress = timeline.progress();
          const selection = gsap.utils.clamp(0, 1, (progress - discoveryStart) / (discoveryEnd - discoveryStart));
          scroll.current.phase = progress;
          position.current.value = selection * last;
          setIndex(Math.round(position.current.value));
          paintRef.current?.();
        },
      });
      timeline.to({}, { duration: 1 });
      trigger.current = timeline.scrollTrigger;
      return () => {
        trigger.current = null;
        scroll.current.phase = discoveryStart;
        paintRef.current?.();
      };
    });
    return () => {
      motionTween.current?.kill();
      media.revert();
    };
  }, { scope: root, dependencies: [songs.length, last], revertOnUpdate: true });

  function select(next) {
    const target = gsap.utils.clamp(0, last, next);
    const pinned = trigger.current;
    const start = position.current.value;
    motionTween.current?.kill();
    if (pinned?.isActive) {
      const progress = discoveryStart + (discoveryEnd - discoveryStart) * target / (last || 1);
      window.scrollTo({ top: Math.round(pinned.start + (pinned.end - pinned.start) * progress), behavior: "instant" });
      ScrollTrigger.update();
      pinned.getTween()?.progress(1);
    }
    scroll.current.phase = discoveryStart;
    position.current.value = start;
    setIndex(Math.round(start));
    motionTween.current = gsap.to(position.current, {
      value: target,
      duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : .38,
      ease: "power3.out",
      onUpdate() {
        setIndex(Math.round(position.current.value));
        paintRef.current?.();
      },
    });
  }

  function toggleFocus(next) {
    focusMode.current = next;
    setFocused(next);
    if (next) {
      motionTween.current?.kill();
      position.current.value = current;
      scroll.current.phase = discoveryStart;
      paintRef.current?.();
      requestAnimationFrame(() => closeButton.current?.focus({ preventScroll: true }));
    } else {
      select(current);
      trackButtons.current.get(current)?.focus({ preventScroll: true });
    }
  }

  function endGesture(event, cancelled = false) {
    const drag = gesture.current;
    if (!drag || drag.id !== event.pointerId) return;
    gesture.current = null;
    if (!drag.dragging) return;
    suppressClick.current = !cancelled;
    select(cancelled ? drag.index : Math.round(position.current.value));
  }

  return (
    <div ref={root} className="sound-gallery" data-focus={focused} style={{ "--gallery-color": color }}
      onKeyDown={(event) => {
        if (focused && event.key === "Escape") { event.preventDefault(); toggleFocus(false); }
        if (focused || !song || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
        event.preventDefault();
        select(current + (event.key === "ArrowRight" ? 1 : -1));
      }}>
      <div className="sound-gallery-light" aria-hidden="true" />
      {focused && url && <div key={url} className="sound-gallery-immersive" style={{ backgroundImage: `url(${JSON.stringify(url)})` }} aria-hidden="true" />}
      <header className="sound-gallery-heading">
        <p>02 / THE SOUND GALLERY</p>
        <h2 id="lh-discovery-heading"><span>Tìm thấy âm thanh</span><em>của riêng bạn.</em></h2>
        <p>Mỗi giai điệu mở ra một thế giới khác.</p>
      </header>
      {song ? <>
        {focused && <button ref={closeButton} className="sound-gallery-close" type="button" onClick={() => toggleFocus(false)}><X size={17} /> Về gallery</button>}
        <div ref={stage} className="sound-gallery-stage" role="group" aria-label="Gallery bài hát" data-lenis-prevent-horizontal
          onPointerDown={(event) => {
            suppressClick.current = false;
            if (focused || last === 0 || !event.isPrimary || event.button !== 0) return;
            gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, value: position.current.value, index: current, dragging: false };
          }}
          onPointerMove={(event) => {
            const drag = gesture.current;
            if (drag?.id !== event.pointerId) return;
            const delta = event.clientX - drag.x;
            if (!drag.dragging && (Math.abs(delta) < 8 || Math.abs(delta) < Math.abs(event.clientY - drag.y))) return;
            if (!drag.dragging) {
              drag.dragging = true;
              motionTween.current?.kill();
              stage.current.setPointerCapture(event.pointerId);
            }
            position.current.value = gsap.utils.clamp(0, last, drag.value - delta / Math.min(170, stage.current.clientWidth * .33));
            setIndex(Math.round(position.current.value));
            paintRef.current?.();
          }}
          onPointerLeave={(event) => { if (!gesture.current?.dragging) endGesture(event, true); }}
          onPointerUp={(event) => endGesture(event)}
          onPointerCancel={(event) => endGesture(event, true)}>
          {songs.map((track, item) => {
            const distance = Math.abs(item - current);
            if (distance > 3) return null;
            const active = item === current;
            const playing = player.playing && player.song?._id === track._id;
            return <button type="button" key={track._id} className="sound-gallery-cover"
              ref={(element) => { if (element) trackButtons.current.set(item, element); else trackButtons.current.delete(item); }}
              data-active={active} data-distance={distance} disabled={focused && !active}
              aria-current={active ? "true" : undefined}
              aria-label={`${active ? (focused ? "Về gallery" : "Khám phá") : "Chọn"} ${track.title}${playing ? ", đang phát" : ""}`}
              onPointerMove={(event) => {
                if (event.pointerType !== "mouse" || event.buttons || focused) return;
                const bounds = event.currentTarget.getBoundingClientRect();
                event.currentTarget.style.setProperty("--tilt-x", `${(0.5 - (event.clientY - bounds.top) / bounds.height) * 15}deg`);
                event.currentTarget.style.setProperty("--tilt-y", `${((event.clientX - bounds.left) / bounds.width - .5) * 15}deg`);
              }}
              onClick={(event) => {
                if (suppressClick.current && event.detail) { suppressClick.current = false; return; }
                if (active) toggleFocus(!focused);
                else {
                  select(item);
                  if (event.detail === 0) trackButtons.current.get(item)?.focus({ preventScroll: true });
                }
              }}>
              <span className="sound-gallery-cover-face">
                <AlbumCover coverImage={track.coverImage} />
                {active && !focused && <span className="sound-gallery-explore">Khám phá <ArrowUpRight size={15} /></span>}
                {playing && <span className="sound-gallery-playing discovery-equalizer" aria-hidden="true"><i /><i /><i /><i /></span>}
              </span>
            </button>;
          })}
        </div>
        <div className="sound-gallery-caption">
          <div aria-live="polite" aria-atomic="true">
            <div className="sound-gallery-meta" key={`${song._id}:${focused}`}>
              <h3>{song.title}</h3>
              <p>{song.artistDetails?.name ?? song.artist}</p>
              {song.genre && <p className="sound-gallery-genre">{song.genre}</p>}
            </div>
          </div>
          <div className="sound-gallery-actions">
            <PlayControl song={song} player={player} />
            <FavoriteSongButton song={song} />
            <Link to={`/songs/${encodeURIComponent(song._id)}`}>Chi tiết <ArrowUpRight size={15} /></Link>
            {(song.albumDetails?._id ?? song.albumId) && <Link to={`/albums/${encodeURIComponent(song.albumDetails?._id ?? song.albumId)}`}>Album <ArrowUpRight size={15} /></Link>}
          </div>
          {!focused && <div className="sound-gallery-nav">
            <button type="button" disabled={current === 0} aria-label="Bài trước" onClick={() => select(current - 1)}><ChevronLeft size={20} /></button>
            <div className="sound-gallery-progress">
              <progress max={songs.length} value={current + 1} aria-label="Vị trí trong gallery" />
              <span>{current + 1} / {songs.length}</span>
            </div>
            <button type="button" disabled={current === last} aria-label="Bài tiếp theo" onClick={() => select(current + 1)}><ChevronRight size={20} /></button>
          </div>}
        </div>
      </> : children}
      <Link className="sound-gallery-library lh-button lh-outline" to="/songs">Mở thư viện <ArrowUpRight size={16} /></Link>
    </div>
  );
}
