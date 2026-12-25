import { usePosition } from "../../contexts/musicPlayerContext";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { formatPlaybackTime } from "../../utils/formatPlaybackTime";

function Waveform({ data }) {
  const gradient = useId();
  return <svg className="studio-timeline__waveform" aria-hidden="true"
    viewBox={`0 0 ${data.width} 100`} preserveAspectRatio="none">
    <defs><linearGradient id={gradient}><stop stopColor="var(--dock-light)" /><stop offset="1" stopColor="var(--studio-gold)" /></linearGradient></defs>
    <path className="studio-timeline__waveform-track" d={data.path} />
    <path className="studio-timeline__waveform-played" d={data.path}
      style={{ clipPath: "inset(0 calc(100% - var(--studio-progress)) 0 0)", stroke: `url(#${gradient})` }} />
  </svg>;
}

export default function StudioTimeline({ player, mini = false, covered = false, roomStage=false }) {
  const time = usePosition();
  const position = player.inactive ? 0 : time;
  const { duration, song, seek } = player;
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
  const sharedRoom=!!player.listening?.room || roomStage;
  const canSeek = (!sharedRoom || player.listening.host) && !player.roomLocked && Number.isFinite(duration) && duration > 0;
  const metadataDuration = Number.isFinite(song.durationSeconds) && song.durationSeconds > 0 ? song.durationSeconds : 0;
  const total = duration > 0 ? duration : metadataDuration;
  const progress = total ? Math.max(0, Math.min(100, ((draft ?? position) / total) * 100)) : 0;
  const preview = draft !== null && total ? draft / total : hover;
  const rail = useRef(null);
  const { playing, getAudioElement } = player;
  function timeAtPointer(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !total) return null;
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    return ratio * total;
  }
  useEffect(() => {
    const audio = getAudioElement?.();
    const node = rail.current;
    if (!audio || !node || !total || covered) return;
    let frame;
    function buffer() {
      const ranges = audio.buffered;
      let end = 0;
      for (let i = 0; i < ranges.length; i++) {
        if (ranges.start(i) <= audio.currentTime && audio.currentTime <= ranges.end(i)) end = ranges.end(i);
      }
      node.style.setProperty("--buffered", Math.min(100,end / total * 100) + "%");
    }
    function paint() {
      if (!dragging.current) node.style.setProperty("--studio-progress", Math.min(100,audio.currentTime / total * 100) + "%");
      if (playing && !document.hidden) frame = requestAnimationFrame(paint);
    }
    function sync() {
      cancelAnimationFrame(frame);
      buffer();
      paint();
    }
    sync();
    audio.addEventListener("progress",buffer);
    audio.addEventListener("seeked",sync);
    document.addEventListener("visibilitychange",sync);
    return () => {
      cancelAnimationFrame(frame);
      audio.removeEventListener("progress",buffer);
      audio.removeEventListener("seeked",sync);
      document.removeEventListener("visibilitychange",sync);
    };
  },[playing,getAudioElement,total,covered]);
  const waveform = useMemo(() => {
    if (mini) return null;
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
  }, [song.peaks, compact, mini]);
  return <div className="studio-timeline" data-flip-id={getAudioElement ? "studio-controls" : undefined} data-studio-flip-id={getAudioElement ? "controls" : undefined}>
    <div ref={rail} className="studio-timeline__rail" data-dragging={draft !== null} data-waveform={Boolean(waveform)} style={{ "--studio-progress": `${progress}%` }} onPointerLeave={() => setHover(null)}>
      {waveform && <Waveform data={waveform} />}
      {waveform && <i className="studio-timeline__head" aria-hidden="true" />}
      <input type="range" min="0" max={total || 1} step=".1" value={Math.min(draft ?? position, total || 1)}
        aria-label="Vị trí phát" aria-valuetext={formatPlaybackTime(draft ?? position)} disabled={!canSeek}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          dragging.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          const next = timeAtPointer(event);
          if (next !== null) { setDraft(next); if(!sharedRoom) seek(next); }
        }}
        onPointerUp={(event) => {
          if (!dragging.current) return;
          dragging.current = false;
          const next = timeAtPointer(event);
          if (next !== null) seek(next);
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
          if (dragging.current) {
            const next = timeAtPointer(event);
            if (next !== null) { setDraft(next); if(!sharedRoom) seek(next); }
            return;
          }
          if (!canSeek || event.pointerType !== "mouse") return;
          const rect = event.currentTarget.getBoundingClientRect();
          setHover(Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)));
        }}
        />
      {canSeek && preview !== null && <span className="studio-timeline__tooltip" style={{ left: `${Math.max(5, Math.min(95, preview * 100))}%` }} aria-hidden="true">
        {formatPlaybackTime(preview * total)}
      </span>}
    </div>
    {!mini && <div className="studio-timeline__times"><span>{formatPlaybackTime(draft ?? position)}</span><span>{total ? formatPlaybackTime(total) : song.duration ?? "—"}</span></div>}
  </div>;
}
