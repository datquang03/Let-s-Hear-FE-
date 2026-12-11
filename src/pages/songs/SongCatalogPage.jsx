import { useCallback, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Disc3, Grid2X2, List, Play, Search, X } from "lucide-react";
import SongCard from "../../components/SongCard";
import CardCarousel from "../../components/CardCarousel";
import SongShelves, { ArtistShelf } from "./SongShelves";
import songApi from "../../services/songApi";
import useSongRequest from "./useSongRequest";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import { getMediaUrl } from "../../utils/mediaUrl";
import "./song-pages.css";
import "./song-catalog.css";

const PAGE_SIZE = 12;
const SEARCH_KEYS = ["q", "title", "artist", "album", "genre"];
const songDate = (song) => Date.parse(song.releaseDate ?? song.createdAt) || 0;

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
      {songs.length > 0 ? (
        <CardCarousel className={`song-catalog__carousel song-catalog__carousel--${viewMode}`} label={criteria || releaseDate ? "Kết quả tìm kiếm" : "Tất cả bài hát"}>
          {sorted.map((song) => <SongCard key={song._id} song={song} />)}
        </CardCarousel>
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
  const player = useMusicPlayer();
  const featuredRequest = useCallback((signal) => songApi.getAllSongs({ limit: 8 }, { signal }), []);
  const featuredResult = useSongRequest(featuredRequest);
  const featuredSongs = featuredResult.response?.data ?? [];
  const featured = featuredSongs[0];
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

  function submitSearch(event, key) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get(key).trim();
    setParams(value ? { [key]: value } : {});
  }

  function changeOrder(value) {
    const next = new URLSearchParams(params);
    if (value === "default") next.delete("sort");
    else next.set("sort", value);
    setParams(next, { preventScrollReset: true });
  }

  return (
    <main className={`song-page song-catalog${!isSearch && !libraryGrid ? " song-catalog--shelves" : ""}`}>
      <section className="song-catalog__intro" aria-label={isSearch ? "Tìm kiếm bài hát" : "Thư viện bài hát"}>
        <div className="song-catalog__intro-copy">
          <p className="song-catalog__eyebrow">LET’S HEAR / YOUR WORLD OF SOUND</p>
          <h1>{isSearch ? "Tìm kiếm bài hát" : "Thư viện âm nhạc"}</h1>
          <p>{isSearch ? "Tìm theo tên bài hát, nghệ sĩ, album hoặc thể loại." : "Tìm thấy giai điệu dành riêng cho bạn."}</p>
        </div>
        {!isSearch && <Link className="song-catalog__hero-link" to="/search"><Search size={17} aria-hidden="true" /> Tìm bài hát</Link>}
      </section>
      {!isSearch && !libraryGrid && (
        <section className="song-catalog__spotlight" aria-label="Bài hát nổi bật">
          <div className="song-catalog__spotlight-copy">
            <p>THE WEEKLY SPOTLIGHT / 01</p>
            <h2>Bắt đầu bằng<br /><em>một giai điệu.</em></h2>
            <span>Khám phá những thanh âm mới trong thư viện của bạn.</span>
            {featured && <button type="button" onClick={() => player.playSong(featured)}>
              <Play size={17} fill="currentColor" aria-hidden="true" /> Phát ngay
            </button>}
          </div>
          <div className="song-catalog__spotlight-art" aria-hidden="true">
            {featured && getMediaUrl(featured.coverImage)
              ? <img src={getMediaUrl(featured.coverImage)} alt="" />
              : <Disc3 size={92} strokeWidth={1} />}
            <span className="song-catalog__spotlight-orbit" />
          </div>
        </section>
      )}
      {isSearch && (
        <form className="song-catalog__search" role="search" aria-label="Tìm trong thư viện" onSubmit={(event) => submitSearch(event, "q")}>
          <Search size={20} aria-hidden="true" />
          <input key={criteria || releaseDate} type="search" name="q" defaultValue={searchText} maxLength={100}
            aria-label="Từ khóa tìm bài hát" placeholder="Tên bài hát, nghệ sĩ, album…" />
          {(criteria || releaseDate) && <Link className="song-catalog__clear" to="/search" aria-label="Xóa tìm kiếm"><X size={19} aria-hidden="true" /></Link>}
          <button className="song-page__button" type="submit">Tìm kiếm</button>
        </form>
      )}
      {isSearch && <div className="song-catalog__filters">
        <form onSubmit={(event) => submitSearch(event, "genre")}>
          <label>Thể loại <input key={filters.get("genre") ?? ""} type="search" name="genre" maxLength={100} defaultValue={filters.get("genre") ?? ""} required /></label>
          <button className="song-page__button" type="submit">Lọc thể loại</button>
        </form>
        <form onSubmit={(event) => submitSearch(event, "releaseDate")}>
          <label>Ngày phát hành <input key={releaseDate} type="date" name="releaseDate" defaultValue={releaseDate} required /></label>
          <button className="song-page__button" type="submit">Lọc theo ngày</button>
        </form>
      </div>}
      {isSearch && <ArtistShelf />}
      {!isSearch && !libraryGrid
        ? <SongShelves />
        : <SongResults key={JSON.stringify([isSearch, criteria, releaseDate, page])} criteria={criteria} releaseDate={releaseDate} page={page} libraryGrid={libraryGrid} order={order} onOrder={changeOrder} viewMode={viewMode} onViewMode={setViewMode} />}
    </main>
  );
}
