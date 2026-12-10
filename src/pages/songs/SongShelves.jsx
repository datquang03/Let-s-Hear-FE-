import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, AudioLines, CalendarDays, ChevronLeft, ChevronRight, Clock3, Disc3, Headphones, Music2, UserRound } from "lucide-react";
import SongCard from "../../components/SongCard";
import useAuth from "../../contexts/useAuth";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import songApi from "../../services/songApi";
import { getMediaUrl } from "../../utils/mediaUrl";
import useSongRequest from "./useSongRequest";
import "./song-shelves.css";

const ROW_LIMIT = 12;
const ROWS = [
  { field: "releaseDate", title: "Theo ngày phát hành", Icon: CalendarDays, request: songApi.getSongsByReleaseDate },
];

function ShelfTracks({ songs, label, details }) {
  const track = useRef(null);
  const [edges, setEdges] = useState({ previous: false, next: false });
  const sync = useCallback(() => {
    if (!track.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = track.current;
    const previous = scrollLeft > 2;
    const next = scrollLeft + clientWidth < scrollWidth - 2;
    setEdges((value) => value.previous === previous && value.next === next ? value : { previous, next });
  }, []);

  useEffect(() => {
    const observer = new ResizeObserver(sync);
    observer.observe(track.current);
    return () => observer.disconnect();
  }, [sync, songs.length]);

  function scroll(direction) {
    track.current.scrollBy({
      left: track.current.clientWidth * .82 * direction,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return (
    <div className="song-shelf__carousel">
      <div className="song-shelf__track" ref={track} onScroll={sync} tabIndex={0} role="region" aria-label={label}>
        {songs.map((song) => <SongCard key={song._id} song={song} detail={details?.get(song._id)} />)}
      </div>
      {edges.previous && <button className="song-shelf__arrow song-shelf__arrow--previous" type="button" onClick={() => scroll(-1)} aria-label={`Cuộn trái: ${label}`}><ChevronLeft size={21} /></button>}
      {edges.next && <button className="song-shelf__arrow song-shelf__arrow--next" type="button" onClick={() => scroll(1)} aria-label={`Cuộn phải: ${label}`}><ChevronRight size={21} /></button>}
    </div>
  );
}

const requestArtists = (signal) => songApi.getAllArtists({ signal });

export function ArtistShelf() {
  const { status, response, message, retry } = useSongRequest(requestArtists);
  const [selected, setSelected] = useState(null);
  const panelId = useId();
  const artists = response?.data ?? [];
  const active = artists.find(({ artist }) => artist === selected) ?? artists[0];
  const cover = getMediaUrl(active?.songs.find((song) => song.coverImage)?.coverImage);

  return (
    <section className="song-shelf song-shelf--artists" aria-label="Theo nghệ sĩ">
      <header className="song-shelf__header">
        <div className="song-shelf__title"><UserRound size={22} aria-hidden="true" /><h2>Theo nghệ sĩ</h2></div>
      </header>
      {status === "loading" && <p className="song-shelf__notice" role="status">Đang tải nghệ sĩ…</p>}
      {status !== "loading" && status !== "ready" && (
        <div className="song-shelf__notice"><p role="alert">{message}</p><button type="button" onClick={retry}>Thử lại</button></div>
      )}
      {status === "ready" && (active ? (
        <div className="song-shelf__artist-stage">
          <div className="song-shelf__artists" role="group" aria-label="Chọn nghệ sĩ">
            {artists.map(({ artist, songCount }) => (
              <button type="button" key={artist} aria-pressed={active.artist === artist} aria-controls={panelId}
                onClick={() => setSelected(artist)}>
                <span className="song-shelf__artist-avatar" aria-hidden="true">
                  {artist.split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0]).join("").toLocaleUpperCase("vi")}
                </span>
                <span className="song-shelf__artist-label">
                  <strong>{artist}</strong>
                  <small>{songCount.toLocaleString("vi-VN")} bài hát</small>
                </span>
                <ChevronRight className="song-shelf__artist-chevron" size={16} aria-hidden="true" />
              </button>
            ))}
          </div>
          <div className="song-shelf__artist-songs" id={panelId}>
            <div className="song-shelf__artist-spotlight" key={active.artist}>
              <div className="song-shelf__artist-copy">
                <h3 aria-live="polite">{active.artist}</h3>
                <p><AudioLines size={16} aria-hidden="true" /> {active.songCount.toLocaleString("vi-VN")} bài hát</p>
              </div>
              <div className="song-shelf__artist-art" aria-hidden="true">
                <div className="song-shelf__artist-record" />
                <div className="song-shelf__artist-cover">
                  <Disc3 size={36} />
                  {cover && <img src={cover} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
                </div>
              </div>
            </div>
            <div className="song-shelf__artist-tracks" key={active.artist + "-tracks"}>
              <ShelfTracks songs={active.songs} label={`Bài hát của ${active.artist}`} />
            </div>
          </div>
        </div>
      ) : <p className="song-shelf__notice">Thư viện chưa có nghệ sĩ.</p>)}
    </section>
  );
}

function SongShelf({ title, value, Icon, destination, result }) {
  const label = value ? `${title} · ${value}` : title;

  return (
    <section className="song-shelf" aria-label={label}>
      <header className="song-shelf__header">
        <div className="song-shelf__title"><Icon size={22} aria-hidden="true" /><div><h2>{title}</h2>{value && <p>{value}</p>}</div></div>
        <Link className="song-shelf__all" to={destination}>Xem tất cả <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </header>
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

function FilteredShelf({ row, value }) {
  const request = useCallback((signal) => row.request(value, { limit: ROW_LIMIT }, { signal }), [row, value]);
  const result = useSongRequest(request);
  return <SongShelf {...row} value={value} result={result} destination={`/search?${new URLSearchParams({ [row.field]: value })}`} />;
}

const requestInsights = (signal) => songApi.getMyListeningInsights({ signal });
const number = new Intl.NumberFormat("vi-VN");
const shortDate = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short" });

function ListeningInsights({ latest }) {
  const { listenStats } = useMusicPlayer();
  const insights = useSongRequest(requestInsights, listenStats);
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
        ? <ListeningInsights key={accountId} latest={latest} />
        : <SongShelf title="Bài hát mới" Icon={Music2} result={latest} destination="/songs?view=all" />}
      <ArtistShelf />
      {ROWS.map((row) => {
        const value = songs.find((song) => song[row.field]?.trim())?.[row.field]?.trim();
        if (!value) return null;
        return <FilteredShelf key={row.field} row={row} value={row.field === "releaseDate" ? value.slice(0, 10) : value} />;
      })}
    </div>
  );
}
