import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, ArrowUpRight, Disc3, Search, X } from "lucide-react";
import AlbumCover from "../../components/AlbumCover";
import albumApi from "../../services/albumApi";
import { getMediaUrl } from "../../utils/mediaUrl";
import useSongRequest from "./useSongRequest";
import "./song-pages.css";
import "./album-catalog.css";

const number = new Intl.NumberFormat("vi-VN");
const searchable = (value) => value.toLocaleLowerCase("vi").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
const albumPath = (id) => `/albums/${encodeURIComponent(id)}`;

function AlbumSpotlight({ albums }) {
  const [position, setPosition] = useState(0);
  const index = Math.min(position, albums.length - 1);
  const album = albums[index];
  const neighbor = albums.length > 1 ? albums[(index + 1) % albums.length] : null;
  const cover = getMediaUrl(album.coverImage);
  function step(direction) { setPosition((index + direction + albums.length) % albums.length); }

  return <section className="album-spotlight" aria-label="Khám phá album" onKeyDown={(event) => {
    if (!neighbor || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    step(event.key === "ArrowLeft" ? -1 : 1);
  }}>
    {cover && <img key={cover} className="album-atmosphere" src={cover} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
    <div className="album-spotlight__stage">
      {neighbor && <button type="button" className="album-spotlight__neighbor" onClick={() => step(1)} aria-label={`Chọn album ${neighbor.name}`}>
        <AlbumCover coverImage={neighbor.coverImage} />
      </button>}
      <Link key={album._id} className="album-spotlight__cover" to={albumPath(album._id)} aria-label={`Mở album ${album.name}`}>
        <AlbumCover coverImage={album.coverImage} />
      </Link>
    </div>
    <div className="album-spotlight__copy" key={album._id}>
      <p className="album-eyebrow">Khám phá album</p>
      <h2>{album.name}</h2>
      <Link className="album-action" to={albumPath(album._id)}>Mở album <ArrowUpRight size={16} aria-hidden="true" /></Link>
    </div>
    {neighbor && <div className="album-spotlight__nav" role="group" aria-label="Chọn album">
      <button type="button" onClick={() => step(-1)} aria-label="Album trước"><ArrowLeft size={18} /></button>
      <span aria-live="polite">{index + 1} / {albums.length}</span>
      <button type="button" onClick={() => step(1)} aria-label="Album tiếp theo"><ArrowRight size={18} /></button>
    </div>}
  </section>;
}

export default function AlbumCatalogPage() {
  const { status, response, message, retry } = useSongRequest(albumApi.list);
  const [query, setQuery] = useState("");
  const albums = response?.data ?? [];
  const search = searchable(query.trim());
  const visible = search ? albums.filter(({ name }) => searchable(name).includes(search)) : albums;

  return <main className="song-page album-catalog">
    <div className="album-shell">
      <header className="album-catalog__header">
        <div><p className="album-eyebrow">Let’s Hear / Thư viện</p><h1>Thế giới album</h1></div>
        <Link className="album-text-link" to="/songs">Thư viện bài hát <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </header>
      {status === "loading" && <p className="song-page__notice" role="status">Đang tải album…</p>}
      {(status === "error" || status === "missing") && <div className="song-page__notice">
        <p role="alert">{message}</p><button className="album-action" type="button" onClick={retry}>Thử lại</button>
      </div>}
      {status === "ready" && (albums.length ? <>
        <div className="album-catalog__search" role="search" aria-label="Tìm album">
          <Search size={19} aria-hidden="true" />
          <input type="search" aria-label="Tên album" placeholder="Tìm theo tên album" value={query} onChange={(event) => setQuery(event.target.value)} />
          {query && <button type="button" aria-label="Xóa tìm kiếm" onClick={(event) => {
            event.currentTarget.previousElementSibling.focus();
            setQuery("");
          }}><X size={17} aria-hidden="true" /></button>}
        </div>
        {!search && <AlbumSpotlight albums={albums} />}
        <section className="album-catalog__results" aria-labelledby="album-list-heading">
          <div className="album-section-title">
            <h2 id="album-list-heading">{search ? "Kết quả tìm kiếm" : "Tất cả album"}</h2>
            <p role="status">{number.format(visible.length)}{search ? ` / ${number.format(albums.length)}` : ""} album</p>
          </div>
          {visible.length ? <ul className="album-catalog__grid">
            {visible.map((album) => <li key={album._id}>
              <Link className="album-catalog__card" to={albumPath(album._id)}>
                <AlbumCover coverImage={album.coverImage} />
                <span>{album.name}</span><ArrowUpRight size={17} aria-hidden="true" />
              </Link>
            </li>)}
          </ul> : <p className="song-page__notice">Không tìm thấy album theo tên này.</p>}
        </section>
      </> : <div className="song-page__notice">
        <Disc3 size={30} aria-hidden="true" /><p>Thư viện chưa có album.</p>
        <Link className="album-action" to="/songs">Khám phá bài hát</Link>
      </div>)}
    </div>
  </main>;
}
