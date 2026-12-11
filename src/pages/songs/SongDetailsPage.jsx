import { useCallback, useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowLeft,
  ArrowUpRight,
  AudioLines,
  Disc3,
  ListMusic,
  Pause,
  Play,
  Repeat1,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
} from "lucide-react";
import ArtistAvatar from "../../components/ArtistAvatar";
import CardCarousel from "../../components/CardCarousel";
import FavoriteSongButton from "../../components/FavoriteSongButton";
import { MusicSeek, MusicVolume } from "../../components/MusicControls";
import SongAlbum from "../../components/SongAlbum";
import SongArtist from "../../components/SongArtist";
import SongCard from "../../components/SongCard";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import { getMediaUrl } from "../../utils/mediaUrl";
import { formatPlaybackTime } from "../../utils/formatPlaybackTime";
import useAuth from "../../contexts/useAuth";
import songApi from "../../services/songApi";
import useSongRequest from "./useSongRequest";
import VinylScene from "./VinylScene";
import "./song-pages.css";
import "./song-detail.css";

gsap.registerPlugin(ScrollTrigger);

const formatListens = new Intl.NumberFormat("vi-VN");
const formatDate = new Intl.DateTimeFormat("vi-VN", { dateStyle: "long", timeZone: "UTC" });
const waveform = [24, 34, 49, 32, 70, 41, 58, 83, 63, 39, 91, 72, 37, 53, 76, 98, 67, 45, 70, 57, 31, 65, 84, 49, 74, 89, 53, 41, 68, 45, 57, 36, 56, 28, 46, 31];

function PersonalListens({ songId, live }) {
  const request = useCallback((signal) => songApi.getSongListenStats(songId, { signal }), [songId]);
  const { response } = useSongRequest(request);
  const count = live?.userListens ?? response?.data.userListens;
  return Number.isFinite(count)
    ? <span className="song-detail__personal-listens">Bạn đã nghe {formatListens.format(count)} lần</span>
    : null;
}

function TrackRow({ track, index, activeId, player, navigate }) {
  const cover = getMediaUrl(track.coverImage);
  const isPlaying = activeId === track._id && player.playing;

  function playTrack() {
    player.playSong(track);
    navigate(`/songs/${encodeURIComponent(track._id)}`);
  }

  return (
    <article className={`song-detail__queue-row${isPlaying ? " is-playing" : ""}`}>
      <span className="song-detail__queue-index" aria-hidden="true">
        {isPlaying ? <AudioLines size={17} /> : String(index + 1).padStart(2, "0")}
      </span>
      <div className="song-detail__queue-cover">
        <Disc3 size={20} aria-hidden="true" />
        {cover && <img src={cover} alt="" loading="lazy" onError={(event) => { event.currentTarget.hidden = true; }} />}
      </div>
      <div className="song-detail__queue-title">
        <Link to={`/songs/${encodeURIComponent(track._id)}`} onClick={(event) => {
          if (activeId === track._id) return;
          event.preventDefault();
          playTrack();
        }}>{track.title}</Link>
        <SongArtist song={track} />
      </div>
      <span className="song-detail__queue-duration">{track.duration || "—"}</span>
      <FavoriteSongButton song={track} />
      <button className="song-detail__queue-play" type="button" onClick={playTrack} aria-label={`Phát ${track.title}`}>
        <Play size={16} fill="currentColor" aria-hidden="true" />
      </button>
    </article>
  );
}

function ListeningQueue({ song }) {
  const player = useMusicPlayer();
  const navigate = useNavigate();
  const queue = player.queue ?? [];
  const upcoming = queue.filter((track) => track._id !== player.song?._id).slice(0, 5);
  if (!player.song || !upcoming.length) return null;

  return (
    <section className="song-detail__section song-detail__queue" aria-labelledby="song-queue-heading">
      <header className="song-detail__section-heading">
        <div><p>THE LISTENING QUEUE</p><h2 id="song-queue-heading">Tiếp nối giai điệu</h2></div>
        <span><ListMusic size={16} aria-hidden="true" /> {upcoming.length} bài tiếp theo</span>
      </header>
      <div className="song-detail__queue-list">
        {upcoming.map((track, index) => (
          <TrackRow key={track._id} track={track} index={index} activeId={player.song?._id} player={player} navigate={navigate} />
        ))}
      </div>
      {player.song._id !== song._id && (
        <p className="song-detail__queue-context">Hàng đợi của bài đang phát: <strong>{player.song.title}</strong></p>
      )}
    </section>
  );
}

function ArtistSpotlight({ song }) {
  const name = song.artistDetails?.name ?? song.artist;
  const id = song.artistDetails?._id ?? song.artistId;
  const request = useCallback((signal) => name
    ? songApi.getSongsByArtist(name, { limit: 8 }, { signal })
    : Promise.resolve({ data: [] }), [name]);
  const { status, response } = useSongRequest(request);
  const otherSongs = response?.data.filter((item) => item._id !== song._id).slice(0, 4) ?? [];
  if (!name) return null;

  return (
    <section className="song-detail__section song-detail__artist-spotlight" aria-labelledby="song-artist-heading">
      <div className="song-detail__artist-profile">
        <ArtistAvatar className="song-detail__artist-avatar" name={name} avatar={song.artistDetails?.avatar} />
        <div>
          <p>ARTIST SPOTLIGHT</p>
          <h2 id="song-artist-heading">{name}</h2>
          {id && <Link to={`/artists/${encodeURIComponent(id)}`}>Khám phá nghệ sĩ <ArrowUpRight size={16} aria-hidden="true" /></Link>}
        </div>
      </div>
      {otherSongs.length > 0 && (
        <CardCarousel className="song-detail__artist-tracks" label={`Bài hát khác của ${name}`}>
          {otherSongs.map((track) => <SongCard key={track._id} song={track} />)}
        </CardCarousel>
      )}
      {status === "error" && <p className="song-detail__inline-error" role="alert">Không thể tải các bài hát khác của nghệ sĩ.</p>}
    </section>
  );
}

function AlbumTracks({ song }) {
  const album = song.albumDetails?.name ?? song.album;
  const albumId = song.albumDetails?._id ?? song.albumId;
  const identifier = albumId ?? album;
  const request = useCallback((signal) => identifier
    ? songApi.getSongsByAlbum(identifier, { limit: 8 }, { signal })
    : Promise.resolve({ data: [] }), [identifier]);
  const { response } = useSongRequest(request);
  const tracks = response?.data.filter((item) => item._id !== song._id).slice(0, 4) ?? [];
  if (!identifier || !tracks.length) return null;

  return (
    <section className="song-detail__section song-detail__album-tracks" aria-labelledby="song-album-heading">
      <header className="song-detail__section-heading">
        <div><p>FROM THIS ALBUM</p><h2 id="song-album-heading">Thêm từ {album}</h2></div>
        {albumId && <Link to={`/albums/${encodeURIComponent(albumId)}`}>Xem album <ArrowUpRight size={16} /></Link>}
      </header>
      <CardCarousel label={`Bài hát khác trong album ${album}`}>
        {tracks.map((track) => <SongCard key={track._id} song={track} />)}
      </CardCarousel>
    </section>
  );
}

function RelatedSongs({ song }) {
  const genre = song.genre?.trim();
  const request = useCallback((signal) => songApi.getSongsByGenre(genre, { limit: 12 }, { signal }), [genre]);
  const { status, response, message, retry } = useSongRequest(request);
  const related = response?.data.filter((item) => item._id !== song._id).slice(0, 6) ?? [];
  if (!genre) return null;

  return (
    <section className="song-detail__section song-related" aria-labelledby="song-related-heading">
      <header className="song-detail__section-heading">
        <div><p>CURATED FOR YOUR NEXT LISTEN</p><h2 id="song-related-heading">Tiếp tục khám phá</h2><span>Những giai điệu có thể bạn sẽ yêu thích.</span></div>
        <Link to={`/search?${new URLSearchParams({ genre })}`}>Tìm {genre} <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </header>
      {status === "loading" && <p className="song-detail__inline-notice" role="status">Đang tìm giai điệu tiếp theo…</p>}
      {(status === "error" || status === "missing") && <div className="song-detail__inline-notice"><p role="alert">{message}</p><button type="button" onClick={retry}>Thử lại</button></div>}
      {status === "ready" && (related.length
        ? <CardCarousel className="song-detail__related-tracks" label="Giai điệu được đề xuất">{related.map((item) => <SongCard key={item._id} song={item} />)}</CardCarousel>
        : <p className="song-detail__inline-notice">Hiện chưa có bài hát khác cùng thể loại.</p>)}
    </section>
  );
}

function SongStudio({ song }) {
  const player = useMusicPlayer();
  const { currentUser } = useAuth();
  const live = player.listenStats[song._id];
  const totalListens = live?.totalListens ?? song.totalListens;
  const active = player.song?._id === song._id;
  const playing = active && player.playing;
  const seekPercent = active && player.duration > 0
    ? Math.min(100, (player.position / player.duration) * 100)
    : 0;
  const cover = getMediaUrl(song.coverImage);
  const audio = getMediaUrl(song.audioFile);
  const releaseDate = song.releaseDate ? new Date(song.releaseDate) : null;

  useEffect(() => {
    const hero = document.querySelector(".song-detail__hero");
    if (!hero || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const context = gsap.context(() => {
      gsap.timeline({ defaults: { ease: "power3.out" } })
        .from(".song-detail__artwork", { clipPath: "inset(0 100% 0 0)", scale: .94, duration: .85 })
        .from(".song-detail__eyebrow", { opacity: 0, x: -14, duration: .4 }, "-=.4")
        .from(".song-detail__title-line", { yPercent: 105, opacity: 0, duration: .68, stagger: .08 }, "-=.22")
        .from(".song-detail__artist-line", { opacity: 0, x: 16, duration: .45 }, "-=.34")
        .from(".song-detail__action-row > *", { y: 12, opacity: 0, duration: .35, stagger: .08 }, "-=.2")
        .from(".song-detail__playback", { y: 18, opacity: 0, duration: .5 }, "-=.22");

      ScrollTrigger.create({
        trigger: hero,
        start: "top top",
        end: "bottom top",
        scrub: .8,
        onUpdate: ({ progress }) => {
          gsap.set(".song-detail__stage", { y: progress * 42 });
          gsap.set(".song-detail__copy", { y: progress * -24, opacity: 1 - progress * .45 });
          gsap.set(".song-detail__playback", { scale: 1 - progress * .04, opacity: 1 - progress * .14, transformOrigin: "center" });
        },
      });
    }, hero);
    return () => context.revert();
  }, [song._id]);

  async function shareSong() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: song.title, text: song.artist ?? "", url });
      } catch (error) {
        if (error.name !== "AbortError") console.error("Could not share this song.", error);
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch (error) {
      console.error("Could not copy the song link.", error);
    }
  }

  function playCurrent() {
    if (!audio) return;
    if (active) player.toggle();
    else player.playSong(song);
  }

  const album = song.albumDetails?.name ?? song.album;
  const values = [
    ["Album", album && <SongAlbum song={song} />],
    ["Thể loại", song.genre],
    ["Thời lượng", song.duration],
    ["Phát hành", releaseDate && Number.isFinite(releaseDate.getTime()) ? formatDate.format(releaseDate) : null],
    ["Lượt nghe", Number.isFinite(totalListens) ? formatListens.format(totalListens) : null],
  ].filter(([, value]) => value);

  return (
    <section className="song-detail__hero" aria-label="Không gian thưởng thức bài hát">
      <div className="song-detail__stage">
        <div className="song-detail__stage-glow" aria-hidden="true" />
        <VinylScene playing={playing} />
        <div className="song-detail__artwork">
          <Disc3 className="song-detail__art-fallback" size={76} aria-hidden="true" />
          {cover && <img src={cover} alt={`Ảnh bìa ${song.title}`} onError={(event) => { event.currentTarget.hidden = true; }} />}
          <span className="song-detail__art-shine" aria-hidden="true" />
        </div>
        <span className="song-detail__stage-caption"><Disc3 size={14} /> SIDE A / 001</span>
      </div>

      <div className="song-detail__copy">
        <p className="song-detail__eyebrow"><span>NOW PLAYING</span><b>LET’S HEAR / 001</b></p>
        {song.genre && <span className="song-detail__genre"><AudioLines size={15} aria-hidden="true" /> {song.genre}</span>}
        <h1>
          <span className="song-detail__title-line">{song.title}</span>
        </h1>
        <div className="song-detail__artist-line">
          <SongArtist song={song} className="song-detail__artist" />
          {album && <span className="song-detail__artist-separator" aria-hidden="true">/</span>}
          {album && <SongAlbum song={song} className="song-detail__album-link" />}
        </div>

        <div className="song-detail__action-row">
          {audio && <button className="song-detail__main-play" type="button" onClick={playCurrent} aria-label={playing ? "Tạm dừng bài hát" : "Phát bài hát"}>
            {playing ? <Pause size={21} fill="currentColor" /> : <Play size={21} fill="currentColor" />} {playing ? "Đang phát" : "Phát ngay"}
          </button>}
          <FavoriteSongButton song={song} />
          {typeof navigator.share === "function" && <button className="song-detail__icon-button" type="button" onClick={shareSong} aria-label="Chia sẻ bài hát"><Share2 size={19} /></button>}
        </div>

        {audio ? (
          <div className="song-detail__playback">
            <div className="song-detail__transport">
              <button type="button" className={player.shuffle ? "is-active" : ""} onClick={player.toggleShuffle} aria-label="Phát ngẫu nhiên" aria-pressed={player.shuffle}><Shuffle size={18} /></button>
              <button type="button" onClick={() => player.skip(-1)} disabled={!active || !player.hasPrevious} aria-label="Bài trước"><SkipBack size={19} /></button>
              <button type="button" className="song-detail__transport-play" onClick={playCurrent} aria-label={playing ? "Tạm dừng" : "Phát"}>
                {playing ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
              </button>
              <button type="button" onClick={() => player.skip(1)} disabled={!active || !player.hasNext} aria-label="Bài tiếp theo"><SkipForward size={19} /></button>
              <button type="button" className={player.repeat ? "is-active" : ""} onClick={player.toggleRepeat} aria-label="Lặp lại bài hát" aria-pressed={player.repeat}><Repeat1 size={18} /></button>
              <MusicVolume />
            </div>
            <div className="song-detail__timeline" style={{ "--seek-progress": `${seekPercent}%` }}>
              <div className={`song-detail__wave${playing ? " is-playing" : ""}`} aria-hidden="true">
                {waveform.map((height, index) => <i key={index} className={active && player.duration > 0 && index / waveform.length < player.position / player.duration ? "is-elapsed" : ""} style={{ "--wave-height": `${height}%`, "--wave-delay": `${(index % 8) * -.09}s` }} />)}
              </div>
              <span className="song-detail__wave-note">Decorative waveform</span>
              <MusicSeek active={active} />
              <div className="song-detail__times"><span>{formatPlaybackTime(active ? player.position : 0)}</span><span>{active && player.duration ? formatPlaybackTime(player.duration) : song.duration}</span></div>
            </div>
          </div>
        ) : <p className="song-detail__unavailable">Bài hát chưa có tệp âm thanh.</p>}

        <div className="song-detail__metadata" aria-label="Thông tin bài hát">
          {values.map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}
        </div>
        {currentUser && <PersonalListens key={currentUser._id ?? currentUser.id} songId={song._id} live={live} />}

      </div>
    </section>
  );
}

function SongDetails({ songId }) {
  const request = useCallback((signal) => songApi.getSongById(songId, { signal }), [songId]);
  const { status, response, message, retry } = useSongRequest(request);

  if (status === "loading") return <p className="song-page__notice" role="status">Đang tải bài hát…</p>;
  if (status !== "ready") return (
    <div className="song-page__notice">
      <h1>{status === "missing" ? "Không tìm thấy bài hát" : "Không thể tải bài hát"}</h1>
      <p role="alert">{message}</p>
      {status === "error" && <button className="song-page__button" type="button" onClick={retry}>Thử lại</button>}
    </div>
  );

  const song = response.data;

  return (
    <div className="song-detail-layout">
      <SongStudio song={song} />
      <ListeningQueue song={song} />
      <ArtistSpotlight song={song} />
      <AlbumTracks song={song} />
      {song.genre?.trim() && <RelatedSongs song={song} />}
    </div>
  );
}

export default function SongDetailsPage() {
  const { songId } = useParams();
  return (
    <main className="song-page song-detail-page">
      <Link className="song-page__back" to="/songs"><ArrowLeft size={18} aria-hidden="true" /> Thư viện âm nhạc</Link>
      <SongDetails key={songId} songId={songId} />
    </main>
  );
}
