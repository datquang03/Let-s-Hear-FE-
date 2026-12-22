import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Clock3, Disc3, Headphones, Pause, Play } from "lucide-react";
import { useMusicPlayer } from "../contexts/musicPlayerContext";
import { getMediaUrl } from "../utils/mediaUrl";
import FavoriteSongButton from "./FavoriteSongButton";
import SongArtist from "./SongArtist";
import SongAlbum from "./SongAlbum";
import "./song-card.css";

const formatListens = new Intl.NumberFormat("vi-VN");
const NOTE_BURST = [
  ["♪", -69, -47, -30, "#7c3aed"],
  ["♫", -34, -84, 24, "#e52d96"],
  ["♬", 19, -95, -18, "#5543df"],
  ["♪", 64, -63, 35, "#e54a69"],
  ["♫", 79, 5, 45, "#187bbf"],
  ["♪", 37, 55, 18, "#8a36d6"],
  ["♬", -43, 47, -28, "#d03c98"],
];
const METER = [44, 74, 48, 100, 58, 87, 38];

export default function SongCard({ song, detail = undefined, alreadySaved = false }) {
  const { _id, title, genre, duration, coverImage } = song;
  const coverUrl = getMediaUrl(coverImage);
  const destination = `/songs/${encodeURIComponent(_id)}`;
  const navigate = useNavigate();
  const card = useRef(null);
  const timer = useRef(null);
  const [burst, setBurst] = useState(null);
  const player = useMusicPlayer();
  const active = player.song?._id === _id;
  const Icon = active && player.playing ? Pause : Play;
  const totalListens = player.listenStats[_id]?.totalListens ?? song.totalListens;

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function openSong(event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    event.preventDefault();
    if (timer.current !== null) return;
    const bounds = card.current.getBoundingClientRect();
    const { clientX, clientY, detail } = event;
    setBurst(detail ? { left: clientX - bounds.left, top: clientY - bounds.top } : { left: "50%", top: "53%" });
    timer.current = window.setTimeout(() => navigate(destination), 360);
  }

  return (
    <article className={`song-card${burst ? " song-card--burst" : ""}`} ref={card}>
      <div className="song-card__media">
        <div className="song-card__cover">
          <Disc3 className="song-card__fallback" size={76} strokeWidth={1} aria-hidden="true" />
          {coverUrl && (
            <img
              key={coverUrl}
              src={coverUrl}
              alt=""
              loading="lazy"
              decoding="async"
              onError={(event) => { event.currentTarget.hidden = true; }}
            />
          )}
          {genre && <span className="song-card__genre">{genre}</span>}
          <span className="song-card__meter" aria-hidden="true">
            {METER.map((height, index) => <i key={index} style={{ "--bar-height": `${height}%`, "--bar-delay": `${index * -0.17}s` }} />)}
          </span>
        </div>
        <div className="song-card__favorite">
          <FavoriteSongButton key={_id} song={song} alreadySaved={alreadySaved} />
        </div>
        {song.audioFile && (
          <button
            className="song-card__play"
            type="button"
            onClick={() => {
              if (active) player.toggle();
              else if (player.playSong(song)) navigate(destination);
            }}
            aria-label={(active && player.playing ? "Tạm dừng " : "Phát ") + title}
          >
            <Icon size={19} fill="currentColor" aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="song-card__body">
        <h3><Link className="song-card__link" to={destination} onClick={openSong}>{title}</Link></h3>
        <SongArtist song={song} className="song-card__artist" />
        <SongAlbum song={song} className="song-card__album" />
        {detail && <p className="song-card__detail">{detail}</p>}
        <div className="song-card__meta">
          {duration && <span><Clock3 size={15} aria-hidden="true" />{duration}</span>}
          {Number.isFinite(totalListens) && (
            <span><Headphones size={15} aria-hidden="true" />{formatListens.format(totalListens)} lượt nghe</span>
          )}
        </div>
      </div>
      {burst && (
        <span className="song-card__burst" style={burst} aria-hidden="true">
          {NOTE_BURST.map(([note, x, y, rotation, color]) => (
            <span key={x} style={{ "--note-x": `${x}px`, "--note-y": `${y}px`, "--note-rotation": `${rotation}deg`, "--note-color": color }}>{note}</span>
          ))}
        </span>
      )}
    </article>
  );
}
