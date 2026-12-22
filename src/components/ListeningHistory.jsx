import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Disc3 } from "lucide-react";
import useAuth from "../contexts/useAuth";
import { useMusicPlayer } from "../contexts/musicPlayerContext";
import songApi from "../services/songApi";
import { getMediaUrl } from "../utils/mediaUrl";
import FavoriteSongButton from "./FavoriteSongButton";
import "./listening-history.css";

const dateLabel = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });
const dayLabel = new Intl.DateTimeFormat("vi-VN", { dateStyle: "full" });

function ListeningTrack({ song, playSong, timestamp = undefined }) {
  const listened = timestamp ? new Date(timestamp) : null;
  const cover = getMediaUrl(song.coverImage);
  const Row = song.audioFile ? "button" : "div";

  return (
    <li>
      <Row className="listening-history__row" {...(song.audioFile && {
        type: "button",
        onClick: () => playSong(song),
        "aria-label": `Phát ${song.title} – ${song.artist}`,
      })}>
        <span className="listening-history__art" aria-hidden="true">
          <Disc3 size={18} />
          {cover && <img key={cover} src={cover} alt="" loading="lazy" onError={(event) => { event.currentTarget.hidden = true; }} />}
        </span>
        <span className="listening-history__copy">
          <span className="listening-history__title">{song.title}</span>
          <span className="listening-history__details">{[song.artist, song.album].filter(Boolean).join(" — ")}</span>
          {listened && Number.isFinite(+listened) && <time dateTime={listened.toISOString()}>{dateLabel.format(listened)}</time>}
        </span>
      </Row>
      <FavoriteSongButton song={song} />
    </li>
  );
}

function RecentTracks({ onNavigate, showTime }) {
  const player = useMusicPlayer();
  const { listenStats } = player;
  const [request, setRequest] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    songApi.getMyListeningInsights({ signal }).then(({ data }) => {
      if (!signal.aborted) setResult({ entries: data?.recentlyPlayed ?? [] });
    }).catch(() => {
      if (!signal.aborted) setResult({ error: true });
    });
    return () => controller.abort();
  }, [request, listenStats]);

  if (!result) return <p role="status">Đang tải lịch sử nghe...</p>;
  if (result.error) return (
    <div className="listening-history__message">
      <p role="alert">Không thể tải lịch sử nghe.</p>
      <button type="button" onClick={() => { setResult(null); setRequest((value) => value + 1); }}>Thử lại</button>
    </div>
  );

  const tracks = result.entries.filter(({ song }) => song?._id);
  const playSong = song => player.song?._id === song._id ? player.toggle() : player.playCollection(tracks.map(row => row.song), song._id, { type: "RECENTLY_PLAYED", name: "Nghe gần đây" });
  if (!tracks.length) return <p>Bạn chưa có bài hát nào trong lịch sử. <Link to="/songs" onClick={onNavigate}>Khám phá bài hát</Link></p>;

  if (showTime) {
    const grouped = new Map();
    for (const entry of tracks) {
      const date = entry.lastListenedAt ? new Date(entry.lastListenedAt) : null;
      const label = date && Number.isFinite(+date) ? dayLabel.format(date) : "Lượt nghe trước";
      const entries = grouped.get(label) ?? [];
      entries.push(entry);
      grouped.set(label, entries);
    }
    return <div className="listening-history-groups">
      {[...grouped].map(([label, entries]) => <section key={label} aria-label={label}>
        <h3>{label}</h3>
        <ul className="listening-history">
          {entries.map(({ song, lastListenedAt }) => <ListeningTrack key={song._id} song={song} playSong={playSong} timestamp={lastListenedAt} />)}
        </ul>
      </section>)}
    </div>;
  }

  return (
    <ul className="listening-history" aria-label="Bài hát đã nghe gần đây">
      {tracks.map(({ song }) => <ListeningTrack key={song._id} song={song} playSong={playSong} />)}
    </ul>
  );
}

export default function ListeningHistory({ onNavigate, showTime = false }) {
  const { currentUser, isLoading } = useAuth();
  if (isLoading) return <p role="status">Đang tải tài khoản...</p>;
  if (!currentUser) return <p><Link to="/login" onClick={onNavigate}>Đăng nhập</Link> để xem lịch sử nghe của bạn.</p>;
  return <RecentTracks key={currentUser._id ?? currentUser.id} onNavigate={onNavigate} showTime={showTime} />;
}
