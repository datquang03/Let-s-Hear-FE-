import { useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, AudioLines, Disc3, Search, X } from "lucide-react";
import SongCard from "../../components/SongCard";
import SongShelves, { ArtistShelf } from "./SongShelves";
import songApi from "../../services/songApi";
import useSongRequest from "./useSongRequest";
import "./song-pages.css";
import "./song-catalog.css";

const PAGE_SIZE = 12;
const SEARCH_KEYS = ["q", "title", "artist", "album", "genre"];
const HERO_BARS = [13, 24, 38, 20, 52, 68, 45, 76, 100, 62, 41, 73, 36, 53, 29, 15];

function SongResults({ criteria, releaseDate, page, libraryGrid }) {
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
      <div className="song-page__grid" aria-hidden="true">{[0, 1, 2].map((item) => <div className="song-catalog__skeleton" key={item} />)}</div>
    </div>
  );
  if (status !== "ready") return (
    <div className="song-page__notice">
      <p role="alert">{message}</p>
      <button className="song-page__button" type="button" onClick={retry}>Thử lại</button>
    </div>
  );

  const { data: songs, pagination } = response;
  const pageLink = (number) => {
    const params = new URLSearchParams(criteria);
    if (libraryGrid) params.set("view", "all");
    if (releaseDate) params.set("releaseDate", releaseDate);
    if (number > 1) params.set("page", number);
    return { search: params.size ? `?${params}` : "" };
  };

  return (
    <>
      <header className="song-catalog__results">
        <h2>{criteria || releaseDate ? "Kết quả tìm kiếm" : "Tất cả bài hát"}</h2>
        <p className="song-page__count" role="status">{pagination.total.toLocaleString("vi-VN")} bài hát</p>
      </header>
      {songs.length > 0 ? (
        <div className="song-page__grid song-catalog__grid">
          {songs.map((song) => <SongCard key={song._id} song={song} />)}
        </div>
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
  const filters = new URLSearchParams();
  if (isSearch) for (const key of SEARCH_KEYS) {
    const value = params.get(key)?.trim();
    if (value) filters.set(key, value);
  }
  const criteria = filters.toString();
  const releaseDate = isSearch && !criteria ? params.get("releaseDate") || "" : "";
  const searchText = filters.values().next().value ?? releaseDate;
  const pageParam = Number(params.get("page"));
  const page = Number.isSafeInteger(pageParam) && pageParam > 0 ? pageParam : 1;
  const libraryGrid = !isSearch && (params.get("view") === "all" || page > 1);

  function submitSearch(event) {
    event.preventDefault();
    const q = new FormData(event.currentTarget).get("q").trim();
    setParams(q ? { q } : {});
  }

  return (
    <main className={`song-page song-catalog${!isSearch && !libraryGrid ? " song-catalog--shelves" : ""}`}>
      <header className={`song-page__hero${isSearch ? " song-page__hero--search" : ""}`}>
        <div>
          <h1>{isSearch ? "Tìm kiếm bài hát" : "Thư viện bài hát"}</h1>
          <p>{isSearch ? "Tìm theo tên bài hát, nghệ sĩ, album hoặc thể loại." : "Khám phá các bài hát có trên Let’s Hear."}</p>
          {!isSearch && <Link className="song-catalog__hero-link" to="/search"><Search size={17} aria-hidden="true" /> Tìm bài hát <ArrowRight size={17} aria-hidden="true" /></Link>}
        </div>
        <div className="song-catalog__art" aria-hidden="true">
          <div className="song-page__vinyl"><span><Disc3 size={29} /></span></div>
          <span className="song-catalog__badge"><AudioLines size={24} /></span>
          <div className="song-catalog__wave">{HERO_BARS.map((height, index) => <i key={index} style={{ "--height": `${height}%`, "--delay": `${index * -.08}s` }} />)}</div>
        </div>
      </header>
      {isSearch && (
        <form className="song-catalog__search" role="search" aria-label="Tìm trong thư viện" onSubmit={submitSearch}>
          <Search size={20} aria-hidden="true" />
          <input key={criteria || releaseDate} type="search" name="q" defaultValue={searchText} maxLength={100}
            aria-label="Từ khóa tìm bài hát" placeholder="Tên bài hát, nghệ sĩ, album…" />
          {(criteria || releaseDate) && <Link className="song-catalog__clear" to="/search" aria-label="Xóa tìm kiếm"><X size={19} aria-hidden="true" /></Link>}
          <button className="song-page__button" type="submit">Tìm kiếm</button>
        </form>
      )}
      {isSearch && <ArtistShelf />}
      {!isSearch && !libraryGrid
        ? <SongShelves />
        : <SongResults key={JSON.stringify([isSearch, criteria, releaseDate, page])} criteria={criteria} releaseDate={releaseDate} page={page} libraryGrid={libraryGrid} />}
    </main>
  );
}
