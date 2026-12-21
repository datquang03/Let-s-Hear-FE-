import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, ArrowUpRight, AudioLines, Disc3, Grid2X2, List, Pause, Play, Search, X } from "lucide-react";
import SonicCollection from "./SonicCollection";
import SongCard from "../../components/SongCard";
import gsap from "gsap";
import AlbumCover from "../../components/AlbumCover";
import FavoriteSongButton from "../../components/FavoriteSongButton";
import SongArtist from "../../components/SongArtist";
import { ArtistShelf } from "./ArtistDiscovery";
import SongShelves from "./SongShelves";
import songApi from "../../services/songApi";
import useSongRequest from "./useSongRequest";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import { getMediaUrl } from "../../utils/mediaUrl";
import "./song-pages.css";
import "./song-catalog.css";

const PAGE_SIZE = 12;
const SEARCH_KEYS = ["q", "title", "artist", "album", "genre"];
const songDate = (song) => Date.parse(song.releaseDate ?? song.createdAt) || 0;

function CatalogTracklist({ songs }) {
  const player = useMusicPlayer();
  return <ol className="song-catalog__tracks">
    {songs.map((song, index) => {
      const active = player.song?._id === song._id;
      const playing = active && player.playing;
      return <li key={song._id} data-playing={playing}>
        <span className="song-catalog__track-index" aria-hidden="true">{playing ? <AudioLines size={16} /> : index + 1}</span>
        <AlbumCover coverImage={song.coverImage} />
        <div className="song-catalog__track-name">
          <Link to={`/songs/${encodeURIComponent(song._id)}`}>{song.title}</Link>
          <SongArtist song={song} />
        </div>
        <span className="song-catalog__track-genre">{song.genre}</span>
        <span className="song-catalog__track-time">{song.duration}</span>
        <FavoriteSongButton song={song} />
        {song.audioFile && <button type="button" className="song-catalog__track-play"
          aria-label={`${playing ? "Tạm dừng" : "Phát"} ${song.title}`}
          onClick={() => active ? player.toggle() : player.playSong(song)}>
          {playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
        </button>}
      </li>;
    })}
  </ol>;
}

const requestFeatured = (signal) => songApi.getAllSongs({ limit: 6 }, { signal });

function CatalogFeature({ onAmbientChange }) {
  const { response } = useSongRequest(requestFeatured);
  const songs = response?.data ?? [];
  const [index, setIndex] = useState(0);
  const [outgoingCover, setOutgoingCover] = useState("");
  const root = useRef(null);
  const outgoingTimer = useRef(null);
  const song = songs[index] ?? songs[0];
  const player = useMusicPlayer();
  const active = song && player.song?._id === song._id;
  const playing = active && player.playing;
  const cover = getMediaUrl(song?.coverImage);
  useEffect(() => () => window.clearTimeout(outgoingTimer.current), []);
  function moveFeatured(nextIndex) {
    if (nextIndex === index) return;
    window.clearTimeout(outgoingTimer.current);
    setOutgoingCover(cover || "");
    setIndex(nextIndex);
    outgoingTimer.current = window.setTimeout(() => setOutgoingCover(""), 760);
  }
  const [accent, setAccent] = useState("#d9c18b");
  useEffect(() => {
    if (!cover) return undefined;
    let cancelled = false;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) return;
        context.drawImage(image, 0, 0, 1, 1);
        const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
        const lift = (channel) => Math.round(channel + (255 - channel) * .34);
        setAccent(`rgb(${lift(red)} ${lift(green)} ${lift(blue)})`);
      } catch { setAccent("#d9c18b"); }
    };
    image.onerror = () => { if (!cancelled) setAccent("#d9c18b"); };
    image.src = cover;
    return () => { cancelled = true; image.onload = null; image.onerror = null; };
  }, [cover]);
  useEffect(() => { onAmbientChange(cover || ""); }, [cover, onAmbientChange]);
  useLayoutEffect(() => {
    if (!root.current) return;
    const media = gsap.matchMedia(root.current);
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.timeline({ defaults: { ease: "power3.out" } })
        .from(".song-catalog__feature-backdrop", { opacity: 0, scale: 1.045, duration: .8 }, 0)
        .from(".song-catalog__feature-ambient", { opacity: 0, scale: 1.06, duration: .9 }, 0)
        .from(".song-catalog__feature-cover", { clipPath: "inset(0 100% 0 0)", x: -18, y: 8, duration: .72 }, .04)
        .from(".song-catalog__feature-copy .song-catalog__eyebrow", { opacity: 0, y: 8, duration: .35 }, .08)
        .from(".song-catalog__feature-copy h2 > a", { yPercent: 65, opacity: 0, duration: .58 }, .12)
        .from(".song-catalog__feature-copy .song-catalog__feature-meta", { opacity: 0, y: 9, duration: .4 }, .25)
        .from(".song-catalog__feature-actions > *", { opacity: 0, y: 8, duration: .35, stagger: .06 }, .32);
    });
    return () => media.revert();
  }, [song?._id]);
  if (!song) return null;

  return <section ref={root} className="song-catalog__spotlight" style={{ "--catalog-art-accent": accent }} aria-label="Bài hát nổi bật">
    {cover && <>
      {outgoingCover && <img className="song-catalog__feature-outgoing" key={`outgoing-${outgoingCover}`} src={outgoingCover} alt="" aria-hidden="true" />}
      <img className="song-catalog__feature-ambient" key={`ambient-${cover}`} src={cover} alt="" aria-hidden="true" />
      <img className="song-catalog__feature-backdrop" key={cover} src={cover} alt="" fetchPriority="high" onError={(event) => { event.currentTarget.hidden = true; }} />
    </>}
    <Link key={cover} className="song-catalog__feature-cover" to={`/songs/${encodeURIComponent(song._id)}`} aria-label={song.title}>
      <AlbumCover coverImage={song.coverImage} />
    </Link>
    <div className="song-catalog__feature-copy" key={song._id}>
      <p className="song-catalog__eyebrow">BÀI HÁT NỔI BẬT{song.genre && ` / ${song.genre}`}</p>
      <h2><Link to={`/songs/${encodeURIComponent(song._id)}`}>{song.title}</Link></h2>
      <div className="song-catalog__feature-meta"><SongArtist song={song} />{song.duration && <span>{song.duration}</span>}</div>
      <div className="song-catalog__feature-actions">
        {song.audioFile && <button type="button" className="song-catalog__feature-play" onClick={() => active ? player.toggle() : player.playSong(song)}>
          {playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
          {playing ? "Tạm dừng" : "Phát bài hát"}
        </button>}
        <FavoriteSongButton song={song} />
        <Link className="song-catalog__feature-detail" to={`/songs/${encodeURIComponent(song._id)}`}>Phòng nghe <ArrowUpRight size={16} /></Link>
      </div>
    </div>
    {songs.length > 1 && <div className="song-catalog__feature-nav" role="group" aria-label="Chọn bài nổi bật">
      <button type="button" aria-label="Bài nổi bật trước" onClick={() => moveFeatured((index - 1 + songs.length) % songs.length)}><ArrowLeft size={17} /></button>
      <span key={index} aria-live="polite">{index + 1} / {songs.length}</span>
      <button type="button" aria-label="Bài nổi bật tiếp theo" onClick={() => moveFeatured((index + 1) % songs.length)}><ArrowRight size={17} /></button>
    </div>}
  </section>;
}

function SongResults({ criteria, releaseDate, page, libraryGrid, order, onOrder, viewMode, onViewMode }) {
  const request = useCallback((signal) => {
    const options = { page, limit: PAGE_SIZE };
    if (releaseDate) return songApi.getSongsByReleaseDate(releaseDate, options, { signal });
    if (criteria) return songApi.searchSongs({ ...options, ...Object.fromEntries(new URLSearchParams(criteria)) }, { signal });
    return songApi.getAllSongs(options, { signal });
  }, [criteria, page, releaseDate]);
  const { status, response, message, retry } = useSongRequest(request);

  if (status === "loading") return (
    <div className="song-catalog__loading">
      <p role="status">Đang tải bài hát…</p>
      <div className="card-carousel__track song-catalog__placeholder" aria-hidden="true">{[0, 1, 2].map((item) => <div className="song-catalog__skeleton" key={item} />)}</div>
    </div>
  );
  if (status !== "ready") return (
    <div className="song-page__notice">
      <p role="alert">{message}</p>
      <button className="song-page__button" type="button" onClick={retry}>Thử lại</button>
    </div>
  );

  const { data: songs, pagination } = response;
  const sorted = order === "default" ? songs : [...songs].sort(order === "plays"
    ? (a, b) => (b.totalListens ?? 0) - (a.totalListens ?? 0)
    : (a, b) => songDate(b) - songDate(a));
  const pageLink = (number) => {
    const params = new URLSearchParams(criteria);
    if (libraryGrid) params.set("view", "all");
    if (releaseDate) params.set("releaseDate", releaseDate);
    if (order !== "default") params.set("sort", order);
    if (number > 1) params.set("page", number);
    return { search: params.size ? `?${params}` : "" };
  };

  return (
    <>
      <header className="song-catalog__results">
        <h2>{criteria || releaseDate ? "Kết quả tìm kiếm" : "Tất cả bài hát"}</h2>
        <p className="song-page__count" role="status">{pagination.total.toLocaleString("vi-VN")} bài hát</p>
        <div className="song-catalog__view-toggle" role="group" aria-label="Chế độ hiển thị">
          <button type="button" aria-pressed={viewMode === "grid"} onClick={() => onViewMode("grid")}><Grid2X2 size={16} /> Lưới</button>
          <button type="button" aria-pressed={viewMode === "list"} onClick={() => onViewMode("list")}><List size={16} /> Danh sách</button>
        </div>
        {songs.length > 1 && <label className="song-catalog__sort">
          Sắp xếp trang này
          <select value={order} onChange={(event) => onOrder(event.target.value)}>
            <option value="default">Mặc định</option>
            <option value="latest">Mới nhất</option>
            <option value="plays">Nhiều lượt nghe</option>
          </select>
        </label>}
      </header>
      {songs.length > 0 ? (viewMode === "grid"
        ? <div className="song-catalog__grid">{sorted.map((song) => <SongCard key={song._id} song={song} />)}</div>
        : <CatalogTracklist songs={sorted} />
      ) : (
        <div className="song-page__notice">
          <Disc3 size={30} aria-hidden="true" />
          <p>{pagination.total ? "Trang này không có bài hát." : (criteria || releaseDate) ? "Không tìm thấy bài hát phù hợp." : "Thư viện chưa có bài hát."}</p>
          {page > 1 && <Link className="song-page__button" to={pageLink(1)}>Về trang đầu</Link>}
        </div>
      )}
      {pagination.pages > 1 && page <= pagination.pages && (
        <nav className="song-page__pagination" aria-label="Phân trang bài hát">
          {page > 1 && <Link className="song-page__button" to={pageLink(page - 1)}><ArrowLeft size={16} /> Trang trước</Link>}
          <span>Trang {page} / {pagination.pages}</span>
          {page < pagination.pages && <Link className="song-page__button" to={pageLink(page + 1)}>Trang sau <ArrowRight size={16} /></Link>}
        </nav>
      )}
    </>
  );
}

export default function SongCatalogPage({ isSearch = false }) {
  const [params, setParams] = useSearchParams();
  const [viewMode, setViewMode] = useState("grid");
  const [ambientCover, setAmbientCover] = useState("");
  const navigate = useNavigate();

  const filters = new URLSearchParams();
  if (isSearch) for (const key of SEARCH_KEYS) {
    const value = params.get(key)?.trim();
    if (value) filters.set(key, value);
  }
  const criteria = filters.toString();
  const releaseDate = isSearch && !criteria ? params.get("releaseDate") || "" : "";
  const searchText = [...filters.entries()].find(([key]) => key !== "genre")?.[1] ?? "";
  const order = ["plays", "latest"].includes(params.get("sort")) ? params.get("sort") : "default";
  const pageParam = Number(params.get("page"));
  const page = Number.isSafeInteger(pageParam) && pageParam > 0 ? pageParam : 1;
  const libraryGrid = !isSearch && (params.get("view") === "all" || page > 1);

  if (libraryGrid) return <SonicCollection page={page} order={order} />;

  function submitSearch(event, key) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get(key).trim();
    const next = value ? new URLSearchParams({ [key]: value }) : new URLSearchParams();
    if (isSearch) setParams(next);
    else navigate({ pathname: "/search", search: next.size ? `?${next}` : "" });
  }

  function changeOrder(value) {
    const next = new URLSearchParams(params);
    if (value === "default") next.delete("sort");
    else next.set("sort", value);
    setParams(next, { preventScrollReset: true });
  }

  return (
    <main className={`song-page song-catalog${!isSearch && !libraryGrid ? " song-catalog--shelves" : " song-catalog--collection"}${ambientCover ? " song-catalog--ambient" : ""}`}
      style={ambientCover ? { "--catalog-page-art": `url("${ambientCover}")` } : undefined}>
      <section className="song-catalog__intro" aria-label={isSearch ? "Tìm kiếm bài hát" : "Khám phá âm nhạc"}>
        <div className="song-catalog__intro-copy">
          <p className="song-catalog__eyebrow">LET’S HEAR / {isSearch ? "SONG SEARCH" : "SONIC DISCOVERY"}</p>
          <h1>{isSearch ? "Tìm kiếm bài hát" : libraryGrid ? "Tất cả bài hát" : "Khám phá âm nhạc"}</h1>
          <p>{isSearch ? "Tìm theo tên bài hát, nghệ sĩ, album hoặc thể loại." : "Tìm thấy giai điệu dành riêng cho bạn."}</p>
        </div>
        {!isSearch && <nav aria-label="Duyệt thư viện"><Link aria-current={!libraryGrid ? "page" : undefined} to="/songs">Khám phá</Link><Link aria-current={libraryGrid ? "page" : undefined} to="/songs?view=all">Tất cả bài hát</Link></nav>}
      </section>
      <form className="song-catalog__search" role="search" aria-label="Tìm trong thư viện" onSubmit={(event) => submitSearch(event, "q")}>
          <Search size={20} aria-hidden="true" />
          <input key={criteria || releaseDate} type="search" name="q" defaultValue={searchText} maxLength={100}
            aria-label="Từ khóa tìm bài hát" placeholder="Tên bài hát, nghệ sĩ, album…" />
          {(criteria || releaseDate) && <Link className="song-catalog__clear" to="/search" aria-label="Xóa tìm kiếm"><X size={19} aria-hidden="true" /></Link>}
          <button className="song-page__button" type="submit">Tìm kiếm</button>
      </form>
      {!isSearch && !libraryGrid && <CatalogFeature onAmbientChange={setAmbientCover} />}
      {(isSearch || libraryGrid) && <div className="song-catalog__filters">
        <form onSubmit={(event) => submitSearch(event, "genre")}>
          <label>Thể loại <input key={filters.get("genre") ?? ""} type="search" name="genre" maxLength={100} defaultValue={filters.get("genre") ?? ""} required /></label>
          <button className="song-page__button" type="submit">Lọc thể loại</button>
        </form>
        <form onSubmit={(event) => submitSearch(event, "releaseDate")}>
          <label>Ngày phát hành <input key={releaseDate} type="date" name="releaseDate" defaultValue={releaseDate} required /></label>
          <button className="song-page__button" type="submit">Lọc theo ngày</button>
        </form>
        <form onSubmit={(event) => submitSearch(event, "artist")}>
          <label>Nghệ sĩ <input key={filters.get("artist") ?? ""} type="search" name="artist" maxLength={100} defaultValue={filters.get("artist") ?? ""} required /></label>
          <button className="song-page__button" type="submit">Lọc nghệ sĩ</button>
        </form>
      </div>}
      {!isSearch && !libraryGrid
        ? <SongShelves />
        : <SongResults key={JSON.stringify([isSearch, criteria, releaseDate, page])} criteria={criteria} releaseDate={releaseDate} page={page} libraryGrid={libraryGrid} order={order} onOrder={changeOrder} viewMode={viewMode} onViewMode={setViewMode} />}
      {isSearch && !criteria && !releaseDate && <ArtistShelf />}
    </main>
  );
}
