import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Clock3, Headphones, Music2 } from "lucide-react";
import CompactTracks from "./CompactTracks";
import { ArtistShelf } from "./ArtistDiscovery";
import CardCarousel from "../../components/CardCarousel";
import SongCard from "../../components/SongCard";
import useAuth from "../../contexts/useAuth";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import songApi from "../../services/songApi";
import useSongRequest from "./useSongRequest";
import "./song-shelves.css";

const ROW_LIMIT = 12;

function ShelfTracks({ songs, label, details }) {
  return (
    <CardCarousel className="song-shelf__carousel" label={label}>
      {songs.map((song) => <SongCard key={song._id} song={song} detail={details?.get(song._id)} />)}
    </CardCarousel>
  );
}

function SongShelf({ title, value, Icon, destination, result, children }) {
  const label = value ? `${title} · ${value}` : title;

  return (
    <section className="song-shelf" aria-label={label}>
      <header className="song-shelf__header">
        <div className="song-shelf__title"><Icon size={22} aria-hidden="true" /><div><h2>{title}</h2>{value && <p>{value}</p>}</div></div>
        <Link className="song-shelf__all" to={destination}>Xem tất cả <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </header>
      {children}
      <ShelfContent result={result} label={label} songs={result.response?.data.slice(0, ROW_LIMIT) ?? []} />
    </section>
  );
}

function ShelfContent({ result, label, songs, details, empty = "Chưa có bài hát trong nhóm này." }) {
  const { status, message, retry } = result;
  if (status === "loading") return <p className="song-shelf__notice" role="status">Đang tải bài hát…</p>;
  if (status !== "ready") return (
    <div className="song-shelf__notice"><p role="alert">{message}</p><button type="button" onClick={retry}>Thử lại</button></div>
  );
  if (!songs.length) return <p className="song-shelf__notice">{empty}</p>;
  return <ShelfTracks songs={songs} label={label} details={details} />;
}

function FreshFrequencies({ result, songs }) {
  const [range, setRange] = useState("all");
  const [now] = useState(() => Date.now());
  const filtered = range === "all" ? songs : songs.filter((song) => {
    const date = Date.parse(song.releaseDate);
    if (!Number.isFinite(date)) return false;
    const age = now - date;
    return range === "today" ? new Date(date).toDateString() === new Date(now).toDateString() : age >= 0 && age <= (range === "7d" ? 7 : 30) * 86400000;
  });
  return <section className="song-shelf song-shelf--fresh" aria-label="Giai điệu mới">
    <header className="song-shelf__header"><div className="song-shelf__title"><Music2 size={22} /><div><h2>Giai điệu mới</h2><p>FRESH FREQUENCIES</p></div></div><Link className="song-shelf__all" to="/songs?view=all">Xem tất cả <ArrowUpRight size={16} /></Link></header>
    <div className="song-fresh__filters" role="group" aria-label="Lọc bài hát mới">
      {[["today", "Hôm nay"], ["7d", "7 ngày qua"], ["30d", "30 ngày qua"], ["all", "Tất cả"]].map(([id, title]) => <button type="button" key={id} aria-pressed={range === id} onClick={() => setRange(id)}>{title}</button>)}
    </div>
    {result.status === "loading" ? <p className="song-shelf__notice" role="status">Đang tải bài hát…</p> : result.status !== "ready" ? <div className="song-shelf__notice"><p role="alert">{result.message}</p><button type="button" onClick={result.retry}>Thử lại</button></div> : filtered.length ? <CompactTracks songs={filtered.slice(0, ROW_LIMIT)} label="Giai điệu mới" /> : <p className="song-shelf__notice">Không có bài hát trong khoảng thời gian này.</p>}
  </section>;
}

const requestInsights = (signal) => songApi.getMyListeningInsights({ signal });
const number = new Intl.NumberFormat("vi-VN");
const shortDate = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short" });

function PersonalShelves({ latest }) {
  const { listenStats } = useMusicPlayer();
  const insights = useSongRequest(requestInsights, listenStats);
  return <>
    <ListeningInsights latest={latest} insights={insights}/>
    <ArtistShelf history={insights.response?.data} waiting={insights.status === "loading"}/>
  </>;
}

function ListeningInsights({ latest, insights }) {
  const [selected, setSelected] = useState(null);
  const { recentlyPlayed = [], mostPlayed = [] } = insights.response?.data ?? {};
  const recent = recentlyPlayed.filter(({ song }) => song?._id);
  const frequent = mostPlayed.filter(({ song }) => song?._id);
  const active = selected ?? (insights.status !== "ready" || recent.length ? "recent" : frequent.length ? "frequent" : "latest");
  const views = [
    { id: "recent", label: "Nghe gần đây", Icon: Clock3, entries: recent, empty: "Bài bạn nghe sẽ xuất hiện ở đây." },
    { id: "frequent", label: "Nghe nhiều nhất", Icon: Headphones, entries: frequent, empty: "Chưa có thống kê lượt nghe của bạn." },
    { id: "latest", label: "Bài hát mới", Icon: Music2 },
  ];
  const view = views.find(({ id }) => id === active);
  const isLatest = active === "latest";
  const songs = isLatest ? (latest.response?.data ?? []).slice(0, ROW_LIMIT) : view.entries.map(({ song }) => song);
  const details = isLatest ? undefined : new Map(view.entries.map(({ song, lastListenedAt, userListens }) => {
    if (active === "frequent") return [song._id, `${number.format(userListens)} lượt nghe của bạn`];
    const timestamp = Date.parse(lastListenedAt);
    return [song._id, Number.isFinite(timestamp) ? `Đã nghe ${shortDate.format(timestamp)}` : ""];
  }));

  return (
    <section className="song-shelf song-insights" aria-labelledby="song-insights-title">
      <header className="song-shelf__header">
        <div className="song-shelf__title"><Headphones size={22} aria-hidden="true" /><h2 id="song-insights-title">Nhạc của bạn</h2></div>
        <Link className="song-shelf__all" to="/songs?view=all">Tất cả bài hát <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </header>
      <div className="song-insights__views" role="group" aria-label="Chọn danh sách bài hát">
        {views.map(({ id, label, Icon }) => (
          <button type="button" key={id} aria-pressed={active === id} onClick={() => setSelected(id)}>
            <Icon size={16} aria-hidden="true" /> {label}
          </button>
        ))}
      </div>
      <ShelfContent key={active} result={isLatest ? latest : insights} label={view.label} songs={songs} details={details} empty={view.empty} />
    </section>
  );
}

export default function SongShelves() {
  const { currentUser } = useAuth();
  const accountId = currentUser?._id ?? currentUser?.id;
  const request = useCallback((signal) => songApi.getAllSongs({ limit: 24 }, { signal }), []);
  const latest = useSongRequest(request);
  const songs = latest.response?.data ?? [];

  return (
    <div className="song-shelves">
      {accountId
        ? <PersonalShelves key={accountId} latest={latest} />
        : <><SongShelf title="Bài hát mới" Icon={Music2} result={latest} destination="/songs?view=all" /><ArtistShelf /></>}
      <FreshFrequencies result={latest} songs={songs} />
    </div>
  );
}
