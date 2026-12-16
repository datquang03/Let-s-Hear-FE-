import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { LocateFixed, Settings2, X } from "lucide-react";
import useLyricsSync from "./useLyricsSync";
import "./studio-lyrics.css";

const emptyCues = [];
const sparks = [[-29, -19], [-14, -35], [7, -40], [26, -27], [39, -9], [27, 16]];

function useLyricsAutoScroll(viewport, active, { index, jump, running, follow, reduced }) {
  const lastJump = useRef(-1);
  useLayoutEffect(() => {
    const area = viewport.current;
    const row = active.current;
    const jumped = lastJump.current !== jump;
    lastJump.current = jump;
    if (!area) return;
    if (!follow) {
      area.scrollTo({ top: area.scrollTop, behavior: "instant" });
      return;
    }
    let scroll;
    function center(instant) {
      const top = row ? row.offsetTop + row.offsetHeight / 2 - area.clientHeight / 2 : 0;
      scroll?.kill();
      if (instant) area.scrollTo({ top, behavior: "instant" });
      else scroll = gsap.to(area, {
        scrollTop: Math.max(0, Math.min(top, area.scrollHeight - area.clientHeight)),
        duration: .56, ease: "power3.out", overwrite: "auto",
      });
    }
    center(reduced || jumped || !running);
    let viewportHeight = area.clientHeight;
    let rowHeight = row?.offsetHeight;
    const resize = new ResizeObserver(() => {
      if (viewportHeight === area.clientHeight && rowHeight === row?.offsetHeight) return;
      viewportHeight = area.clientHeight;
      rowHeight = row?.offsetHeight;
      center(true);
    });
    resize.observe(area);
    if (row) resize.observe(row);
    return () => { resize.disconnect(); scroll?.kill(); };
  }, [viewport, active, index, jump, running, follow, reduced]);
}

function LyricsCue({ cue, index, activeIndex, rowRef, seek, duration, fill }) {
  const line = index === activeIndex;
  const [wrapped, setWrapped] = useState(false);
  const content = useRef(null);
  useLayoutEffect(() => {
    if (!line || !fill || !content.current) return;
    const node = content.current;
    function measure() {
      const range = document.createRange();
      range.selectNodeContents(node);
      setWrapped(new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size > 1);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [line, fill]);
  const text = <span ref={line ? content : null} dir="auto" data-fill={line && fill && !wrapped}>{cue.lines.join("\n")}</span>;
  return <li ref={line ? rowRef : null} data-distance={Math.min(4, Math.abs(index - activeIndex))}
    data-before={index < activeIndex} aria-current={line ? "true" : undefined}>
    {line && cue.lines.length > 0 && <span className="studio-lyrics__sparks" aria-hidden="true">{sparks.map(([x, y]) => <i key={x} data-x={x} data-y={y} />)}</span>}
    {cue.lines.length ? <button type="button" disabled={duration <= 0 || cue.time > duration} onClick={() => seek(cue.time)}>{text}</button>
      : <span className="studio-lyrics__rest" aria-label="Đoạn nhạc không lời">· · ·</span>}
  </li>;
}

export default function StudioLyrics({ lyrics, player, reduced, analysis, onClose }) {
  const title = useId();
  const root = useRef(null);
  const viewport = useRef(null);
  const active = useRef(null);
  const [follow, setFollow] = useState(true);
  const [flat, setFlat] = useState(false);
  const [fill, setFill] = useState(true);
  const [large, setLarge] = useState(false);
  const [glow, setGlow] = useState(true);
  const cues = lyrics.kind === "timed" ? lyrics.cues : emptyCues;
  const { activeIndex, running, jump } = useLyricsSync({
    cues, getAudioElement: player.getAudioElement, viewport, fill: fill && !reduced,
    reactive: glow && analysis && !reduced,
  });
  useLyricsAutoScroll(viewport, active, { index: activeIndex, jump, running, follow: follow && cues.length > 0, reduced });
  useLayoutEffect(() => {
    if (reduced) return;
    const context = gsap.context(() => {
      gsap.from(".studio-lyrics__header, .studio-lyrics__viewport", {
        x: 22, opacity: 0, duration: .43, stagger: .07, ease: "power3.out", clearProps: "opacity,transform",
      });
    }, root);
    return () => context.revert();
  }, [reduced]);

  const previousCue = useRef(null);
  useEffect(() => {
    const previous = previousCue.current;
    previousCue.current = { activeIndex, jump };
    if (!previous || previous.jump !== jump || previous.activeIndex + 1 !== activeIndex ||
      reduced || flat || !running || !follow) return;
    const particles = active.current?.querySelectorAll(".studio-lyrics__sparks i");
    if (!particles?.length) return;
    const burst = gsap.fromTo(particles, { x: 0, y: 0, scale: .35, opacity: .78 }, {
      x: (_, node) => Number(node.dataset.x), y: (_, node) => Number(node.dataset.y),
      scale: .15, opacity: 0, stagger: .018, duration: .55, ease: "power2.out",
      clearProps: "transform,opacity",
    });
    return () => { burst.revert(); };
  }, [activeIndex, jump, reduced, flat, running, follow]);
  function seek(time) {
    player.seek(time);
    setFollow(true);
  }

  return <section ref={root} id="studio-lyrics" className="studio-lyrics" aria-labelledby={title}
    data-flat={flat || reduced} data-large={large} data-running={running}>
    <header className="studio-lyrics__header">
      <h2 id={title}>Lời bài hát</h2>
      {cues.length > 0 && !follow && <button type="button" className="studio-lyrics__return" onClick={() => setFollow(true)}>
        <LocateFixed size={17} aria-hidden="true" /> Về lời đang phát
      </button>}
      <details className="studio-lyrics__settings">
        <summary title="Cài đặt lời bài hát" aria-label="Cài đặt lời bài hát"><Settings2 size={20} aria-hidden="true" /></summary>
        <fieldset><legend>Hiển thị lời</legend>
          <label><input type="checkbox" checked={flat || reduced} disabled={reduced} onChange={event => setFlat(event.target.checked)} /> Giảm hiệu ứng 3D</label>
          <label><input type="checkbox" checked={large} onChange={event => setLarge(event.target.checked)} /> Chữ lớn</label>
          {cues.length > 0 && <><label><input type="checkbox" checked={follow} onChange={event => setFollow(event.target.checked)} /> Tự cuộn theo bài hát</label>
            <label><input type="checkbox" checked={fill && !reduced} disabled={reduced} onChange={event => setFill(event.target.checked)} /> Tô sáng ước lượng theo dòng</label>
            <label><input type="checkbox" checked={glow && !reduced} disabled={reduced} onChange={event => setGlow(event.target.checked)} /> Ánh sáng theo âm thanh</label></>}
        </fieldset>
      </details>
      <button type="button" className="studio-icon" aria-label="Đóng lời bài hát" title="Đóng lời bài hát" onClick={onClose}><X size={20} /></button>
    </header>
    <div ref={viewport} className="studio-lyrics__viewport" data-lenis-prevent tabIndex={0} role="region" aria-labelledby={title}
      data-timed={cues.length > 0} onWheel={() => setFollow(false)} onTouchMove={() => setFollow(false)}
      onPointerDown={event => { if (event.target === event.currentTarget) setFollow(false); }}
      onKeyDown={event => {
        if (["PageUp", "PageDown", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) setFollow(false);
      }}>
      {cues.length > 0 ? <ol className="studio-lyrics__cues">
        <li className="studio-lyrics__intro" aria-hidden={activeIndex >= 0} aria-label="Đoạn nhạc mở đầu"><span className="studio-lyrics__rest">· · ·</span></li>
        {cues.map((cue, index) => <LyricsCue key={cue.time} cue={cue} index={index} activeIndex={activeIndex} rowRef={active}
          seek={seek} duration={player.duration} fill={fill && !reduced} />)}
      </ol> : lyrics.kind === "plain" ? <p className="studio-lyrics__plain" dir="auto">{lyrics.text}</p>
        : <p className="studio-lyrics__empty">Bài hát này chưa có lời.</p>}
    </div>
  </section>;
}
