import { useCallback } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, AudioLines, Pause, Play } from "lucide-react";
import AlbumCover from "../../components/AlbumCover";
import FavoriteSongButton from "../../components/FavoriteSongButton";
import SongArtist from "../../components/SongArtist";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import albumApi from "../../services/albumApi";
import songApi from "../../services/songApi";
import { getMediaUrl } from "../../utils/mediaUrl";
import useSongRequest from "./useSongRequest";
import "./song-pages.css";
import "./album-catalog.css";

const PAGE_SIZE = 20;
const number = new Intl.NumberFormat("vi-VN");

function AlbumTrack({ song, index, playing, play }) {
  return <li className="album-track" data-playing={playing}>
    <span className="album-track__index" aria-hidden="true">{playing ? <AudioLines size={18} /> : String(index).padStart(2, "0")}</span>
    <AlbumCover coverImage={song.coverImage} />
    <div className="album-track__title">
      <Link to={`/songs/${encodeURIComponent(song._id)}`}>{song.title}</Link>
      <SongArtist song={song} />
    </div>
    <span className="album-track__duration">{song.duration}</span>
    <FavoriteSongButton song={song} />
    {song.audioFile && <button className="album-track__play" type="button" onClick={play}
      aria-label={`${playing ? "Tạm dừng" : "Phát"} ${song.title}`}>
      {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
    </button>}
  </li>;
}

function AlbumStudio({ album, page }) {
  const player = useMusicPlayer();
  const trackRequest = useCallback((signal) => songApi.getSongsByAlbum(album._id, { page, limit: PAGE_SIZE }, { signal }), [album._id, page]);
  const { status, response, message, retry } = useSongRequest(trackRequest);
  const tracks = response?.data ?? [];
  const pagination = response?.pagination;
  const playable = tracks.some(track => track.audioFile);
  const current = player.song;
  const albumPlaying = player.playing && (tracks.some(track => track._id === current?._id) ||
    (current?.albumDetails?._id ?? current?.albumId) === album._id);
  const cover = getMediaUrl(album.coverImage);
  const pageLink = (value) => ({ search: value > 1 ? `?page=${value}` : "" });
  function playTrack(track) {
    if (current?._id === track._id && player.playing) player.toggle();
    else player.playCollection(tracks, track._id);
  }

  return <>
    <header className="album-detail__hero" data-playing={albumPlaying}>
      {cover && <img className="album-atmosphere" src={cover} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
      <div className="album-detail__stage">
        <div className="album-detail__record" aria-hidden="true"><AlbumCover coverImage={album.coverImage} /></div>
        <div className="album-detail__cover"><AlbumCover coverImage={album.coverImage} /></div>
      </div>
      <div className="album-detail__copy">
        <p className="album-eyebrow">Album</p>
        <h1>{album.name}</h1>
        {pagination && <p className="album-detail__count">{number.format(pagination.total)} bài hát</p>}
        {playable && <button className="album-action" type="button" onClick={() => albumPlaying ? player.toggle() : player.playCollection(tracks, current?._id)}>
          {albumPlaying ? <Pause size={19} fill="currentColor" aria-hidden="true" /> : <Play size={19} fill="currentColor" aria-hidden="true" />}
          {albumPlaying ? "Tạm dừng" : pagination?.pages > 1 ? "Phát trang này" : "Phát album"}
        </button>}
      </div>
    </header>
    <section className="album-detail__songs" aria-labelledby="album-songs-heading">
      <div className="album-section-title">
        <h2 id="album-songs-heading">Danh sách bài hát</h2>
        {pagination?.pages > 1 && <p>Trang {page} / {pagination.pages}</p>}
      </div>
      {status === "loading" && <p className="song-page__notice" role="status">Đang tải bài hát…</p>}
      {(status === "error" || status === "missing") && <div className="song-page__notice">
        <p role="alert">{message}</p><button type="button" className="album-action" onClick={retry}>Thử lại</button>
      </div>}
      {status === "ready" && (tracks.length ? <ol className="album-tracks">
        {tracks.map((track, index) => <AlbumTrack key={track._id} song={track} index={(page - 1) * PAGE_SIZE + index + 1}
          playing={player.playing && current?._id === track._id} play={() => playTrack(track)} />)}
      </ol> : <div className="song-page__notice">
        <p>{pagination.total ? "Trang này không có bài hát." : "Album này chưa có bài hát."}</p>
        {page > 1 && <Link className="album-action" to={pageLink(1)}>Về trang đầu</Link>}
      </div>)}
      {pagination?.pages > 1 && page <= pagination.pages && <nav className="song-page__pagination" aria-label="Phân trang album">
        {page > 1 && <Link className="album-text-link" to={pageLink(page - 1)}><ArrowLeft size={16} /> Trang trước</Link>}
        <span>Trang {page} / {pagination.pages}</span>
        {page < pagination.pages && <Link className="album-text-link" to={pageLink(page + 1)}>Trang sau <ArrowRight size={16} /></Link>}
      </nav>}
    </section>
  </>;
}

function AlbumProfile({ id, page }) {
  const request = useCallback((signal) => albumApi.get(id, { signal }), [id]);
  const { status, response, message, retry } = useSongRequest(request);
  if (status === "loading") return <p className="song-page__notice" role="status">Đang tải album…</p>;
  if (status !== "ready") return <div className="song-page__notice">
    <h1>{status === "missing" ? "Không tìm thấy album" : "Không thể tải album"}</h1>
    <p role="alert">{message}</p>
    {status === "error" && <button className="album-action" type="button" onClick={retry}>Thử lại</button>}
  </div>;
  return <AlbumStudio key={page} album={response.data} page={page} />;
}

export default function AlbumDetailsPage() {
  const { albumId } = useParams();
  const [params] = useSearchParams();
  const requestedPage = Number(params.get("page"));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  return <main className="song-page album-detail">
    <div className="album-shell">
      <nav className="album-detail__back" aria-label="Đường dẫn">
        <Link className="album-text-link" to="/albums"><ArrowLeft size={17} aria-hidden="true" /> Tất cả album</Link>
      </nav>
      <AlbumProfile key={albumId} id={albumId} page={page} />
    </div>
  </main>;
}
