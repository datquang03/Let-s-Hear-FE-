export default function SongLyrics({ lyrics }) {
  const text = lyrics.kind === "timed"
    ? lyrics.cues.map(({ lines }) => lines.join("\n")).join("\n").trim()
    : lyrics.text;

  if (!text) return null;

  return (
    <section id="song-lyrics" className="song-detail__section" aria-labelledby="song-lyrics-heading">
      <header className="song-detail__section-heading"><div><h2 id="song-lyrics-heading">Lời bài hát</h2></div></header>
      <div className="song-lyrics__scroll" data-lenis-prevent tabIndex={0} role="region" aria-labelledby="song-lyrics-heading">
        <p className="song-lyrics__plain" dir="auto">{text}</p>
      </div>
    </section>
  );
}
