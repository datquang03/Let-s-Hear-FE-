import { useEffect, useRef, useState } from "react";
import { Maximize2, LocateFixed } from "lucide-react";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import useLyricsSync from "../../components/studio/useLyricsSync";

const noCues = [];

export default function SongLyrics({ lyrics, song }) {
  const player = useMusicPlayer();
  const active = player.song?._id === song._id;
  const area = useRef(null);
  const [manual, setManual] = useState(false);
  const timed = lyrics.kind === "timed";
  const cues = active && timed ? lyrics.cues : noCues;
  const { activeIndex, jump } = useLyricsSync({ cues, getAudioElement: player.getAudioElement,
    viewport: area, fill: false });
  const index = cues.length ? activeIndex : -1;

  useEffect(() => {
    const node = area.current;
    const line = node?.querySelector('[aria-current="true"]');
    if (manual || !line) return;
    node.scrollTo({ top: line.offsetTop - (node.clientHeight - line.offsetHeight) / 2,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [index, jump, manual]);

  const interrupt = () => { if (cues.length) setManual(true); };
  return <section id="song-lyrics" className="inside-card inside-lyrics" aria-labelledby="song-lyrics-heading">
    <header className="inside-heading">
      <h2 id="song-lyrics-heading">Lời bài hát</h2>
      {active && lyrics.kind !== "empty" &&
        <button onClick={() => player.studioRef.current?.openLyrics()}><Maximize2 size={16} /> Mở Lyrics Studio</button>}
    </header>
    {lyrics.kind === "empty" ? <p>Chưa có lời cho bài hát này.</p> :
      <div ref={area} data-lenis-prevent className="inside-lines" tabIndex={0} role="region"
        aria-label="Lời bài hát" onWheel={interrupt} onTouchMove={interrupt}
        onPointerDown={e => { if (e.target === area.current) interrupt(); }}
        onKeyDown={e => { if (["ArrowDown","ArrowUp","PageUp","PageDown","Home","End"].includes(e.key)) interrupt(); }}>
        {timed ? lyrics.cues.map(({ time, lines }, i) =>
          <button key={time} disabled={!active || !player.duration} aria-current={index === i}
            onClick={() => { player.seek(time); setManual(false); }} dir="auto">
            {lines.join("\n") || "♪"}
          </button>) : <p dir="auto">{lyrics.text}</p>}
      </div>}
    {manual && active && <button className="inside-resync" onClick={() => setManual(false)}>
      <LocateFixed size={16} /> Về lời đang phát
    </button>}
    {!active && lyrics.kind !== "empty" && song.audioFile &&
      <button className="inside-resync" onClick={() => player.playSong(song)}>Phát bài hát để mở Lyrics Studio</button>}
  </section>;
}
