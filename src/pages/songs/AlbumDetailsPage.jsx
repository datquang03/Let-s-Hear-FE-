import { useCallback, useLayoutEffect, useRef } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, Ellipsis, Pause, Play } from "lucide-react";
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

import { AlbumScene, RelatedAlbums } from "./AlbumScene";
import { useArtworkPalette } from "./albumData";
import "./album-detail.css";

const PAGE_SIZE = 20;

function AlbumTrack({ song, index, playing, active, play }) {
  const player = useMusicPlayer();
  const row = useRef(null);
  useLayoutEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { entry.target.classList.add("seen"); observer.disconnect(); }
    });
    observer.observe(row.current);
    return () => observer.disconnect();
  }, []);
  return <li className="album-track" ref={row} data-playing={active} data-paused={!playing} style={{ "--delay": (index-1)%8*35+"ms" }}>
    <button className="album-track__index" disabled={!song.audioFile} onClick={play} aria-label={(playing ? "Tạm dừng " : "Phát ")+song.title}>
      {active ? <span className="equalizer"><i/><i/><i/><i/></span> : <><span>{String(index).padStart(2,"0")}</span><Play size={15} fill="currentColor"/></>}
    </button>
    <AlbumCover coverImage={song.coverImage} />
    <div className="album-track__title">
      <Link to={`/songs/${encodeURIComponent(song._id)}`}>{song.title}</Link>
      <SongArtist song={song} />
    </div>
    <span className="album-track__duration">{song.duration}</span>
    <div className="row-fav"><FavoriteSongButton song={song} /></div>
    {song.audioFile && <button className="album-track__play" type="button" onClick={play}
      aria-label={`${playing ? "Tạm dừng" : "Phát"} ${song.title}`}>
      {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
    </button>}
    <details className="track-menu" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }}
      onKeyDown={e => { if (e.key === "Escape") e.currentTarget.open = false; }}>
      <summary aria-label={"Tùy chọn "+song.title}><Ellipsis size={19}/></summary>
      <div onClick={e => e.currentTarget.parentElement.open = false}>
        <Link to={"/songs/"+encodeURIComponent(song._id)}>Chi tiết bài hát</Link>
        {song.audioFile && <button onClick={() => player.playNext(song)}>Phát tiếp theo</button>}
        {song.audioFile && <button onClick={() => player.addToQueue(song)}>Thêm vào hàng đợi</button>}
        <div className="mobile-fav"><FavoriteSongButton song={song}/></div>
      </div>
    </details>
  </li>;
}

function AlbumStudio({ album, page }) {
  const player = useMusicPlayer();
  const trackRequest = useCallback(async signal => {
    const fetchPage = page => songApi.getSongsByAlbum(album._id, { page, limit: PAGE_SIZE }, { signal });
    const first = await fetchPage(1);
    const data = [...first.data];
    for (let p = 2; p <= first.pagination?.pages; p++) data.push(...(await fetchPage(p)).data);
    return { data, pagination: first.pagination };
  }, [album._id]);
  const { status, response, message, retry } = useSongRequest(trackRequest);
  const tracks = response?.data ?? [];
  const pagination = response?.pagination;
  const current = player.song;
  const active = tracks.some(track => track._id === current?._id) ||
    (current?.albumDetails?._id ?? current?.albumId) === album._id;
  const palette = useArtworkPalette(getMediaUrl(album.coverImage));
  const pageLink = (value) => ({ search: value > 1 ? `?page=${value}` : "" });
  function playTrack(track) {
    if (current?._id === track._id && player.playing) player.toggle();
    else player.playCollection(tracks, track._id, { type: "ALBUM", id: album._id, name: album.name });
  }

  return <div style={{ "--album-gold": palette.accent, "--ambient": palette.ambient, "--secondary": palette.secondary }}>
    <AlbumScene album={album} tracks={tracks} active={active} loading={status === "loading"} ready={status === "ready"} />
    <section className="album-detail__songs" aria-labelledby="album-songs-heading">
      {album.description && <p style={{whiteSpace:"pre-line",overflowWrap:"anywhere",maxWidth:"72ch",lineHeight:1.65,marginBottom:24}}>{album.description}</p>}
      <div className="album-section-title">
        <h2 id="album-songs-heading">Danh sách bài hát</h2>
        {pagination?.pages > 1 && <p>Trang {page} / {pagination.pages}</p>}
      </div>
      {status === "loading" && <SkeletonRows/>}
      {(status === "error" || status === "missing") && <div className="song-page__notice">
        <p role="alert">{message}</p><button type="button" className="album-action" onClick={retry}>Thử lại</button>
      </div>}
      {status === "ready" && (tracks.length > (page-1)*PAGE_SIZE ? <ol className="album-tracks">
        {tracks.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE).map((track, index) => <AlbumTrack key={track._id} song={track} index={(page - 1) * PAGE_SIZE + index + 1}
          active={current?._id === track._id} playing={player.playing && current?._id === track._id} play={() => playTrack(track)} />)}
      </ol> : <div className="song-page__notice">
        <p>{pagination?.total ? "Trang này không có bài hát." : "Album này chưa có bài hát."}</p>
        {page > 1 && <Link className="album-action" to={pageLink(1)}>Về trang đầu</Link>}
      </div>)}
      {pagination?.pages > 1 && page <= pagination.pages && <nav className="song-page__pagination" aria-label="Phân trang album">
        {page > 1 && <Link className="album-text-link" to={pageLink(page - 1)}><ArrowLeft size={16} /> Trang trước</Link>}
        <span>Trang {page} / {pagination.pages}</span>
        {page < pagination.pages && <Link className="album-text-link" to={pageLink(page + 1)}>Trang sau <ArrowRight size={16} /></Link>}
      </nav>}
    </section>
    {tracks.length > 0 && <RelatedAlbums album={album} tracks={tracks}/>}
  </div>;
}

function SkeletonRows() {
  return <div className="scene-rows" role="status" aria-label="Đang tải bài hát"><i/><i/><i/><i/></div>;
}

function AlbumProfile({ id, page }) {
  const request = useCallback((signal) => albumApi.get(id, { signal }), [id]);
  const { status, response, message, retry } = useSongRequest(request);
  const preview = useLocation().state?.preview;
  useLayoutEffect(() => { window.scrollTo({top:0,behavior:"instant"}); }, [id,page]);
  const reduced = useReducedMotion();
  if (status !== "ready" && status !== "loading") return <div className="song-page__notice">
    <h1>{status === "missing" ? "Không tìm thấy album" : "Không thể tải album"}</h1>
    <p role="alert">{message}</p>
    {status === "error" && <button className="album-action" type="button" onClick={retry}>Thử lại</button>}
  </div>;
  return <div className="scene-profile">
    <AnimatePresence initial={false}>
      {status === "loading" && preview?._id !== id
        ? <motion.div key="loading" className="scene-loading" role="status" aria-label="Đang tải album"
            exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : .3 }}>
            <div className="scene"><div className="scene-bg"/><div className="scene-stage"/><div><i/><i/><i/></div></div><SkeletonRows/>
          </motion.div>
        : <AlbumStudio key="studio" album={response?.data ?? preview} page={page} />}
    </AnimatePresence>
  </div>;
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
