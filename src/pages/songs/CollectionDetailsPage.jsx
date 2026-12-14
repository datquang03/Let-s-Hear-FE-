import { useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import SongCard from "../../components/SongCard";
import CardCarousel from "../../components/CardCarousel";
import useSongRequest from "./useSongRequest";
import "./song-pages.css";
import "./collection-detail.css";

const PAGE_SIZE = 20;
const number = new Intl.NumberFormat("vi-VN");

function CollectionSongs({ id, page, label, getSongs }) {
  const request = useCallback((signal) => getSongs(id, { page, limit: PAGE_SIZE }, { signal }), [id, page, getSongs]);
  const { status, response, message, retry } = useSongRequest(request);
  if (status === "loading") return <p className="song-page__notice" role="status">Đang tải bài hát…</p>;
  if (status !== "ready") return <div className="song-page__notice">
    <p role="alert">{message}</p><button type="button" className="song-page__button" onClick={retry}>Thử lại</button>
  </div>;

  const { data: songs, pagination } = response;
  const pageLink = (nextPage) => ({ search: nextPage > 1 ? `?page=${nextPage}` : "" });

  return (
    <section className="collection-detail__songs" aria-labelledby="collection-songs-heading">
      <div className="collection-detail__songs-heading">
        <h2 id="collection-songs-heading">Bài hát</h2>
        {label === "Album" && <span>{number.format(pagination.total)} bài</span>}
      </div>
      {songs.length > 0 ? <CardCarousel label={`Bài hát trong ${label.toLocaleLowerCase("vi")}`}>
        {songs.map((song) => <SongCard key={song._id} song={song} />)}
      </CardCarousel> : <div className="song-page__notice">
        <p>{pagination.total ? "Trang này không có bài hát." : `${label} này chưa có bài hát trong thư viện.`}</p>
        {page > 1 && <Link className="song-page__button" to={pageLink(1)}>Về trang đầu</Link>}
      </div>}
      {pagination.pages > 1 && page <= pagination.pages && <nav className="song-page__pagination" aria-label="Phân trang bài hát">
        {page > 1 && <Link className="song-page__button" to={pageLink(page - 1)}><ArrowLeft size={16} aria-hidden="true" /> Trang trước</Link>}
        <span>Trang {page} / {pagination.pages}</span>
        {page < pagination.pages && <Link className="song-page__button" to={pageLink(page + 1)}>Trang sau <ArrowRight size={16} aria-hidden="true" /></Link>}
      </nav>}
    </section>
  );
}

function CollectionProfile({ id, page, config }) {
  const { get, getSongs, label, Cover, ProfileContent } = config;
  const request = useCallback((signal) => get(id, { signal }), [get, id]);
  const subject = label.toLocaleLowerCase("vi");
  const { status, response, message, retry } = useSongRequest(request);
  if (status === "loading") return <p className="song-page__notice" role="status">Đang tải {subject}…</p>;
  if (status !== "ready") return <div className="song-page__notice">
    <h1>{status === "missing" ? "Không tìm thấy" : "Không thể tải"} {subject}</h1>
    <p role="alert">{message}</p>
    {status === "error" && <button className="song-page__button" type="button" onClick={retry}>Thử lại</button>}
  </div>;

  const record = response.data;
  return (
    <>
      <header className="collection-detail__hero">
        <Cover {...record} />
        <div className="collection-detail__title">
          {config.className && <p>{label}</p>}
          <h1>{record.name}</h1>
        </div>
      </header>
      {ProfileContent && <ProfileContent record={record} />}
      <CollectionSongs key={page} id={id} page={page} label={label} getSongs={getSongs} />
    </>
  );
}

export default function CollectionDetailsPage({ id, config }) {
  const [params] = useSearchParams();
  const requestedPage = Number(params.get("page"));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  return (
    <main className={config.className ? `song-page ${config.className}` : "song-page"}>
      <Link className="song-page__back" to={config.backHref}><ArrowLeft size={18} aria-hidden="true" /> {config.backLabel}</Link>
      <CollectionProfile key={id} id={id} page={page} config={config} />
    </main>
  );
}
