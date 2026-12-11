import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Disc3, Search, X } from "lucide-react";
import AlbumCover from "../../components/AlbumCover";
import CardCarousel from "../../components/CardCarousel";
import albumApi from "../../services/albumApi";
import useSongRequest from "./useSongRequest";
import "./song-pages.css";
import "./album-catalog.css";

const number = new Intl.NumberFormat("vi-VN");
const searchable = (value) => value.toLocaleLowerCase("vi").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");

export default function AlbumCatalogPage() {
  const { status, response, message, retry } = useSongRequest(albumApi.list);
  const [query, setQuery] = useState("");
  const albums = response?.data ?? [];
  const search = searchable(query.trim());
  const visible = search ? albums.filter(({ name }) => searchable(name).includes(search)) : albums;
  const cover = albums.find((album) => album.coverImage)?.coverImage;

  return (
    <main className="song-page album-catalog">
      <header className="album-catalog__hero">
        <div>
          <h1>Album</h1>
          <p>Khám phá các album trong thư viện Let’s Hear.</p>
        </div>
        <div className="album-catalog__hero-art" aria-hidden="true">
          <div className="album-vinyl" />
          <AlbumCover coverImage={cover} />
        </div>
      </header>
      {status === "loading" && <p className="song-page__notice" role="status">Đang tải album…</p>}
      {(status === "error" || status === "missing") && <div className="song-page__notice">
        <p role="alert">{message}</p><button className="song-page__button" type="button" onClick={retry}>Thử lại</button>
      </div>}
      {status === "ready" && (albums.length ? (
        <section aria-labelledby="album-list-heading">
          <div className="album-catalog__toolbar">
            <div>
              <h2 id="album-list-heading">Tất cả album</h2>
              <p role="status">{number.format(visible.length)}{search ? ` / ${number.format(albums.length)}` : ""} album</p>
            </div>
            <div className="album-catalog__search" role="search" aria-label="Tìm album">
              <Search size={19} aria-hidden="true" />
              <input type="search" aria-label="Tên album" placeholder="Tìm theo tên album" value={query} onChange={(event) => setQuery(event.target.value)} />
              {query && <button type="button" aria-label="Xóa tìm kiếm" onClick={(event) => {
                event.currentTarget.previousElementSibling.focus();
                setQuery("");
              }}><X size={17} aria-hidden="true" /></button>}
            </div>
          </div>
          {visible.length ? <CardCarousel key={search} className="album-catalog__carousel" label="Danh sách album" list>
            {visible.map((album) => <li key={album._id}>
              <Link className="album-catalog__card" to={`/albums/${encodeURIComponent(album._id)}`}>
                <AlbumCover coverImage={album.coverImage} />
                <span className="album-catalog__card-name">{album.name}</span>
                <span className="album-catalog__arrow" aria-hidden="true"><ArrowUpRight size={18} /></span>
              </Link>
            </li>)}
          </CardCarousel> : <p className="song-page__notice">Không tìm thấy album theo tên này.</p>}
        </section>
      ) : <div className="song-page__notice">
        <Disc3 size={30} aria-hidden="true" />
        <p>Thư viện chưa có album.</p>
        <Link className="song-page__button" to="/songs">Khám phá bài hát</Link>
      </div>)}
    </main>
  );
}
