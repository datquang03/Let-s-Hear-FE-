import { useEffect, useRef } from "react";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import useLyricsSync from "../../components/studio/useLyricsSync";

const noCues = [];

export default function SongLyrics({ song, lyrics }) {
  const player = useMusicPlayer();
  const scrollArea = useRef(null);
  const activeLine = useRef(null);
  const isCurrentSong = player.song?._id === song._id;
  const { activeIndex: cueIndex } = useLyricsSync({
    cues: isCurrentSong && lyrics.kind === "timed" ? lyrics.cues : noCues,
    getAudioElement: player.getAudioElement,
    viewport: scrollArea,
    fill: false,
  });
  const activeIndex = isCurrentSong ? cueIndex : -1;

  useEffect(() => {
    const area = scrollArea.current;
    const line = activeLine.current;
    if (!area) return;
    if (!line) { area.scrollTop = 0; return; }
    const top = area.scrollTop + line.getBoundingClientRect().top - area.getBoundingClientRect().top;
    area.scrollTo({
      top: top - (area.clientHeight - line.clientHeight) / 2,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }, [activeIndex, lyrics]);

  if (lyrics.kind === "empty") return null;
  return <section id="song-lyrics" className="song-detail__section" aria-labelledby="song-lyrics-heading">
    <header className="song-detail__section-heading"><div><h2 id="song-lyrics-heading">Lời bài hát</h2></div></header>
    <div className="song-lyrics__scroll" ref={scrollArea} data-lenis-prevent tabIndex={0} role="region" aria-labelledby="song-lyrics-heading">
      {lyrics.kind === "timed" ? <ol className="song-lyrics__lines">
        {lyrics.cues.map(({ time, lines }, index) => <li key={time} ref={index === activeIndex ? activeLine : null}
          aria-current={index === activeIndex ? "true" : undefined}>
          {lines.length && isCurrentSong && player.duration > 0 && time <= player.duration
            ? <button type="button" onClick={() => player.seek(time)}>{lines.join("\n")}</button>
            : lines.join("\n") || "· · ·"}
        </li>)}
      </ol> : <p className="song-lyrics__plain">{lyrics.text}</p>}
    </div>
  </section>;
}
