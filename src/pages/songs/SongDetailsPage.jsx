import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  AlignLeft,
  ArrowLeft,
  ArrowUpRight,
  AudioLines,
  Disc3,
  Ellipsis,
  Maximize2,
  X,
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
import SongLyrics from "./SongLyrics";
import { parseLyrics } from "../../utils/lyrics";
import "./song-pages.css";
import "./song-detail.css";

gsap.registerPlugin(Flip, ScrollTrigger);

const formatListens = new Intl.NumberFormat("vi-VN");
const formatDate = new Intl.DateTimeFormat("vi-VN", { dateStyle: "long", timeZone: "UTC" });
const waveform = [24, 34, 49, 32, 70, 41, 58, 83, 63, 39, 91, 72, 37, 53, 76, 98, 67, 45, 70, 57, 31, 65, 84, 49, 74, 89, 53, 41, 68, 45, 57, 36, 56, 28, 46, 31];

function PersonalListens({ songId, live }) {
  const request = useCallback((signal) => songApi.getSongListenStats(songId, { signal }), [songId]);
  const { response } = useSongRequest(request);
  const count = live?.userListens ?? response?.data?.userListens;
  return Number.isFinite(count)
    ? <span className="song-detail__personal-listens">Bạn đã nghe {formatListens.format(count)} lần</span>
    : null;
}

function TrackRow({ track, index, activeId, player, navigate, inQueue = true }) {
  const cover = getMediaUrl(track.coverImage);
  const isPlaying = activeId === track._id && player.playing;

  function playTrack() {
    const played = inQueue ? player.playFromQueue(track._id) : player.playSong(track);
    if (played) navigate(`/songs/${encodeURIComponent(track._id)}`);
  }

  return (
    <article className={`song-detail__queue-row${isPlaying ? " is-playing" : ""}`}>
      <button className="song-detail__queue-index" type="button" onClick={playTrack} disabled={!track.audioFile}
        aria-label={`${isPlaying ? "Tạm dừng" : "Phát"} ${track.title}`}>
        <span>{String(index + 1).padStart(2, "0")}</span>
        <Play className="song-detail__queue-hover" size={16} fill="currentColor" aria-hidden="true" />
        {isPlaying && <span className="song-detail__queue-meter" aria-hidden="true"><i /><i /><i /></span>}
      </button>
      <div className="song-detail__queue-cover">
        <Disc3 size={20} aria-hidden="true" />
        {cover && <img src={cover} alt="" loading="lazy" onError={(event) => { event.currentTarget.hidden = true; }} />}
      </div>
      <div className="song-detail__queue-title">
        <Link to={`/songs/${encodeURIComponent(track._id)}`}>{track.title}</Link>
        <SongArtist song={track} className="song-detail__artist" />
      </div>
      <span className="song-detail__queue-duration">{track.duration || "—"}</span>
      <FavoriteSongButton song={track} />
      <button className="song-detail__queue-play" type="button" onClick={playTrack} disabled={!track.audioFile}
        aria-label={`${isPlaying ? "Tạm dừng" : "Phát"} ${track.title}`}>
        {isPlaying ? <Pause size={16} fill="currentColor" aria-hidden="true" /> : <Play size={16} fill="currentColor" aria-hidden="true" />}
      </button>
    </article>
  );
}

function ListeningQueue({ song }) {
  const player = useMusicPlayer();
  const navigate = useNavigate();
  const queue = player.queue ?? [];
  const current = queue.findIndex((track) => track._id === player.song?._id);
  const upcoming = current < 0 ? [] : queue.slice(current, current + 6);
  const section = useShelfReveal(upcoming.length);
  if (!upcoming.length) return null;

  return (
    <section ref={section} id="song-studio-queue" tabIndex={-1} className="song-detail__section song-detail__queue" aria-labelledby="song-queue-heading">
      <header className="song-detail__section-heading">
        <div><p>THE LISTENING QUEUE</p><h2 id="song-queue-heading">Tiếp nối giai điệu</h2></div>
        <span><ListMusic size={16} aria-hidden="true" /> {upcoming.length - 1} bài tiếp theo</span>
      </header>
      <div className="song-detail__queue-list">
        {upcoming.map((track, index) => (
          <TrackRow key={track._id} track={track} index={current + index} activeId={player.song?._id} player={player} navigate={navigate} />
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
  const biography = song.artistDetails?.bio ?? song.artistDetails?.biography;
  const id = song.artistDetails?._id ?? song.artistId;
  const request = useCallback((signal) => name
    ? songApi.getSongsByArtist(name, { limit: 8 }, { signal })
    : Promise.resolve({ data: [] }), [name]);
  const { status, response } = useSongRequest(request);
  const otherSongs = response?.data.filter((item) => item._id !== song._id).slice(0, 4) ?? [];
  const section = useShelfReveal(otherSongs.length);
  if (!name) return null;

  return (
    <section ref={section} className={`song-detail__section song-detail__artist-spotlight${song.artistDetails?.avatar ? " has-portrait" : ""}`} aria-labelledby="song-artist-heading">
      <div className="song-detail__artist-profile">
        <ArtistAvatar className="song-detail__artist-avatar" name={name} avatar={song.artistDetails?.avatar} />
        <div>
          <p>ARTIST SPOTLIGHT</p>
          <h2 id="song-artist-heading">{name}</h2>
          {biography && <p className="song-detail__artist-bio">{biography}</p>}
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
  const section = useShelfReveal(tracks.length);
  if (!identifier || !tracks.length) return null;

  return (
    <section ref={section} className="song-detail__section song-detail__album-tracks" aria-labelledby="song-album-heading">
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
  const player = useMusicPlayer();
  const navigate = useNavigate();
  const hasQueue = player.queue.some(track => track._id === player.song?._id);
  const genre = song.genre?.trim();
  const request = useCallback((signal) => songApi.getSongsByGenre(genre, { limit: 12 }, { signal }), [genre]);
  const { status, response, message, retry } = useSongRequest(request);
  const related = response?.data.filter((item) => item._id !== song._id).slice(0, 6) ?? [];
  const section = useShelfReveal(hasQueue ? `cards:${related.length}` : `tracks:${related.length}`);
  if (!genre || (status === "ready" && !related.length)) return null;

  return (
    <section ref={section} className="song-detail__section song-related" aria-labelledby="song-related-heading">
      <header className="song-detail__section-heading">
        <div><p>CURATED FOR YOUR NEXT LISTEN</p><h2 id="song-related-heading">Tiếp tục khám phá</h2><span>Những giai điệu có thể bạn sẽ yêu thích.</span></div>
        <Link to={`/search?${new URLSearchParams({ genre })}`}>Tìm {genre} <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </header>
      {status === "loading" && <p className="song-detail__inline-notice" role="status">Đang tìm giai điệu tiếp theo…</p>}
      {(status === "error" || status === "missing") && <div className="song-detail__inline-notice"><p role="alert">{message}</p><button type="button" onClick={retry}>Thử lại</button></div>}
      {status === "ready" && (hasQueue
        ? <CardCarousel className="song-detail__related-tracks" label="Giai điệu được đề xuất">{related.map((item) => <SongCard key={item._id} song={item} />)}</CardCarousel>
        : <div className="song-detail__queue-list">{related.map((track, index) => (
          <TrackRow key={track._id} track={track} index={index} activeId={player.song?._id} player={player} navigate={navigate} inQueue={false} />
        ))}</div>)}
    </section>
  );
}

function useShelfReveal(itemCount) {
  const section = useRef(null);
  useLayoutEffect(() => {
    if (!section.current) return;
    const media = gsap.matchMedia(section.current);
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const trigger = { trigger: section.current, start: "top 94%", once: true };
      const portrait = section.current.querySelector(".song-detail__artist-avatar");
      const items = section.current.querySelectorAll(".song-detail__queue-row, .song-card__media");
      const timeline = gsap.timeline({ scrollTrigger: trigger, defaults: { ease: "power2.out" } })
        .from(".song-detail__section-heading h2, .song-detail__artist-profile h2", {
          opacity: 0, y: 10, duration: .55, clearProps: "opacity,transform",
        });
      if (portrait) timeline.from(portrait, { clipPath: "inset(0 100% 0 0)", duration: .55 }, 0);
      if (items.length) timeline.from(items, { opacity: .48, y: 10, stagger: .045, duration: .43 }, .12);
    });
    return () => media.revert();
  }, [itemCount]);
  return section;
}

function ArtworkAtmosphere({ cover }) {
  const [palette, setPalette] = useState(null);
  const [layers, setLayers] = useState({ current: cover, previous: null });
  if (layers.current !== cover) setLayers({ current: cover, previous: layers.current });

  useEffect(() => {
    if (!cover) return;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 8;
        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0, 8, 8);
        const pixels = context.getImageData(0, 0, 8, 8).data;
        const sum = [0, 0, 0];
        let weight = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          const rgb = pixels.subarray(i, i + 3);
          const saturation = (Math.max(...rgb) - Math.min(...rgb)) / 255;
          const contribution = (saturation + .12) * pixels[i + 3] / 255;
          rgb.forEach((channel, index) => { sum[index] += channel * contribution; });
          weight += contribution;
        }
        if (weight) setPalette({ cover, color: `rgb(${sum.map(value => Math.round(43 + value / weight * .46)).join(" ")})` });
      } catch {
        // The blurred artwork still provides color when pixel access is restricted.
      }
    };
    image.src = cover;
    return () => { image.onload = null; };
  }, [cover]);

  return <div className="song-detail__atmosphere" aria-hidden="true"
    style={{ "--detail-ambient": palette?.cover === cover ? palette?.color : undefined }}>
    {layers.previous && <img key={`old:${layers.previous}`} className="song-detail__ambient-out" src={layers.previous} alt="" onError={hideImage} />}
    {cover && <img key={cover} className="song-detail__ambient-in" src={cover} alt="" onError={hideImage} />}
    <div />
  </div>;
}

function hideImage(event) {
  event.currentTarget.hidden = true;
}

const modes = [
  { id: "standard", label: "Tiêu chuẩn", Icon: AudioLines },
  { id: "vinyl", label: "Vinyl Studio", Icon: Disc3 },
  { id: "immersive", label: "Đắm chìm", Icon: Maximize2 },
];

function SongStudio({ song, hasLyrics }) {
  const player = useMusicPlayer();
  const { currentUser } = useAuth();
  const [mode, setMode] = useState("standard");
  const [shared, setShared] = useState(null);
  const [failedCover, setFailedCover] = useState(null);
  const heroRef = useRef(null);
  const modeState = useRef(null);
  const modeAnimation = useRef(null);
  const metadata = useRef(null);
  const close = useRef(null);
  const standard = useRef(null);
  const live = player.listenStats[song._id];
  const totalListens = live?.totalListens ?? song.totalListens;
  const active = player.song?._id === song._id;
  const playing = active && player.playing;
  const fraction = active && player.duration > 0 ? Math.min(1, player.position / player.duration) : 0;
  const songCover = getMediaUrl(song.coverImage);
  const albumCover = getMediaUrl(song.albumDetails?.coverImage);
  const cover = songCover && failedCover !== songCover ? songCover : albumCover;
  const audio = getMediaUrl(song.audioFile);
  const album = song.albumDetails?.name ?? song.album;
  const releaseDate = song.releaseDate ? new Date(song.releaseDate) : null;
  const released = releaseDate && Number.isFinite(releaseDate.getTime()) ? formatDate.format(releaseDate) : null;
  const hasQueue = player.queue.some(track => track._id === player.song?._id);

  useLayoutEffect(() => {
    const media = gsap.matchMedia(heroRef.current);
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.timeline({ defaults: { ease: "power3.out" } })
        .fromTo(".song-detail__vinyl-scene", { xPercent: -12, opacity: .25, rotate: -9 }, { xPercent: 0, opacity: 1, rotate: 0, duration: 1.22 })
        .fromTo(".song-detail__artwork", { clipPath: "inset(0 100% 0 0)", scale: .94 }, { clipPath: "inset(0)", scale: 1, duration: .8, clearProps: "clipPath,scale" }, .04)
        .from(".song-detail__title-line", { yPercent: 94, duration: .73 }, .22)
        .from(".song-detail__artist-line", { opacity: .35, y: 9, duration: .55 }, .43)
        .from(".song-detail__playback", { opacity: .25, y: 13, duration: .59 }, .72);
      gsap.timeline({ scrollTrigger: {
        trigger: heroRef.current, start: "top 12%", end: "bottom 22%", scrub: .45,
      } })
        .to(".song-detail__stage", { "--art-drift": "18px", "--vinyl-drift": "-28px", ease: "none" }, 0)
        .to(".song-detail__atmosphere", { "--ambient-dim": .55, ease: "none" }, 0);
      if (metadata.current) gsap.from(metadata.current.querySelectorAll("dl > div"), {
        opacity: .4, x: -6, stagger: .055, duration: .46,
        scrollTrigger: { trigger: metadata.current, start: "top 95%", once: true },
      });
    });
    return () => media.revert();
  }, [song._id]);

  useLayoutEffect(() => {
    if (!modeState.current) return;
    modeAnimation.current = Flip.from(modeState.current, {
      duration: .64, ease: "power3.inOut", scale: true,
      onComplete: () => ScrollTrigger.refresh(),
    });
    modeState.current = null;
    return () => modeAnimation.current?.kill();
  }, [mode]);

  function selectMode(next) {
    if (next === mode) return;
    const hero = heroRef.current;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      modeAnimation.current?.progress(1);
      modeState.current = Flip.getState(hero.querySelectorAll(".song-detail__stage, .song-detail__copy"));
    }
    const wasImmersive = mode === "immersive";
    setMode(next);
    requestAnimationFrame(() => {
      if (next === "immersive") close.current?.focus({ preventScroll: true });
      else if (wasImmersive) standard.current?.focus({ preventScroll: true });
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) ScrollTrigger.refresh();
    });
  }

  useEffect(() => {
    if (mode === "standard") return;
    function onEscape(event) {
      if (event.key === "Escape" && !event.defaultPrevented) {
        standard.current?.click();
      }
    }
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [mode]);

  async function shareSong(copyOnly = false) {
    const url = window.location.href;
    try {
      if (!copyOnly && navigator.share) await navigator.share({ title: song.title, url });
      else {
        await navigator.clipboard.writeText(url);
        setShared({ id: song._id, message: "Đã sao chép liên kết." });
      }
    } catch (error) {
      if (error.name !== "AbortError") setShared({ id: song._id, message: "Không thể chia sẻ liên kết." });
    }
  }

  function playCurrent() {
    if (!audio) return;
    if (active) player.toggle();
    else player.playSong(song);
  }

  const values = [
    ["Album", album && <SongAlbum song={song} />],
    ["Thể loại", song.genre],
    ["Thời lượng", active && player.duration ? formatPlaybackTime(player.duration) : song.duration],
    ["Phát hành", released],
    ["Lượt nghe", Number.isFinite(totalListens) ? formatListens.format(totalListens) : null],
  ].filter(([, value]) => value);

  return <>
    <section ref={heroRef} className="song-detail__hero" data-mode={mode} data-playing={playing}
      aria-label="Không gian thưởng thức bài hát">
      <ArtworkAtmosphere cover={cover} />
      <div className="song-detail__mode-switch" role="group" aria-label="Chế độ nghe">
        {modes.map(({ id, label, Icon }) => <button key={id} ref={id === "standard" ? standard : undefined}
          type="button" aria-pressed={id === mode} onClick={() => selectMode(id)}>
          <Icon size={16} aria-hidden="true" /> {label}
        </button>)}
      </div>
      {mode === "immersive" && <button ref={close} className="song-detail__close" type="button" onClick={() => selectMode("standard")}>
        <X size={19} aria-hidden="true" /> Thoát chế độ đắm chìm
      </button>}

      <div className="song-detail__stage" onPointerMove={(event) => {
        if (event.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty("--tilt-x", `${((top + height / 2 - event.clientY) / height) * 12}deg`);
        event.currentTarget.style.setProperty("--tilt-y", `${((event.clientX - left - width / 2) / width) * 15}deg`);
      }} onPointerLeave={(event) => {
        event.currentTarget.style.removeProperty("--tilt-x");
        event.currentTarget.style.removeProperty("--tilt-y");
      }}>
        <div className="song-detail__stage-glow" aria-hidden="true" />
        <VinylScene playing={playing} cover={cover} mode={mode} />
        <div className="song-detail__artwork" key={cover}>
          <Disc3 className="song-detail__art-fallback" size={76} aria-hidden="true" />
          {cover && <img src={cover} alt={`Ảnh bìa ${song.title}`} onError={(event) => {
            hideImage(event);
            if (cover === songCover && albumCover !== songCover) setFailedCover(songCover);
          }} />}
          <span className="song-detail__art-shine" aria-hidden="true" />
        </div>
      </div>

      <div className="song-detail__copy">
        <div className="song-detail__title-group">
          <div className="song-detail__eyebrow">
            {song.genre && <span>{song.genre}</span>}
            {playing && <span className="song-detail__live"><AudioLines size={15} aria-hidden="true" /> Đang phát</span>}
          </div>
          <h1><span className="song-detail__title-line">{song.title}</span></h1>
          <div className="song-detail__artist-line">
            <SongArtist song={song} className="song-detail__artist" />
            {(album || released) && <div className="song-detail__release">
              {album && <SongAlbum song={song} className="song-detail__album-link" />}
              {released && <span>{released}</span>}
            </div>}
          </div>
        </div>

        <div className="song-detail__playback">
          {audio && <div className="song-detail__timeline" style={{ "--seek-progress": `${fraction * 100}%` }}>
            <div className={`song-detail__wave${playing ? " is-playing" : ""}`} aria-hidden="true">
              {waveform.map((height, index) => <i key={index} className={index / waveform.length < fraction ? "is-elapsed" : ""} style={{ "--wave-height": `${height}%`, "--wave-delay": `${(index % 8) * -.09}s` }} />)}
            </div>
            <MusicSeek active={active} />
            <div className="song-detail__times"><span>{formatPlaybackTime(active ? player.position : 0)}</span><span>{active && player.duration ? formatPlaybackTime(player.duration) : song.duration ?? "—"}</span></div>
          </div>}
          <div className="song-detail__control-deck">
            {audio && <div className="song-detail__transport" role="group" aria-label="Điều khiển phát nhạc">
              <button type="button" title="Phát ngẫu nhiên" onClick={player.toggleShuffle} aria-label="Phát ngẫu nhiên" aria-pressed={player.shuffle}><Shuffle size={18} /></button>
              <button type="button" title="Bài trước" onClick={() => player.skip(-1)} disabled={!active || !player.hasPrevious} aria-label="Bài trước"><SkipBack size={20} /></button>
              <button type="button" className="song-detail__transport-play" onClick={playCurrent} aria-label={playing ? "Tạm dừng" : "Phát bài hát"}>
                {playing ? <Pause size={25} fill="currentColor" /> : <Play size={25} fill="currentColor" />}
              </button>
              <button type="button" title="Bài tiếp theo" onClick={() => player.skip(1)} disabled={!active || !player.hasNext} aria-label="Bài tiếp theo"><SkipForward size={20} /></button>
              <button type="button" title="Lặp lại bài hát" onClick={player.toggleRepeat} aria-label="Lặp lại bài hát" aria-pressed={player.repeat}><Repeat1 size={18} /></button>
            </div>}
            <div className="song-detail__action-row">
              <FavoriteSongButton key={song._id} song={song} />
              {audio && <MusicVolume />}
              {hasLyrics && mode !== "immersive" && <a className="song-detail__icon-button" href="#song-lyrics" aria-label="Đến lời bài hát" title="Lời bài hát"><AlignLeft size={19} /></a>}
              {hasQueue && mode !== "immersive" && <a className="song-detail__icon-button" href="#song-studio-queue" aria-label="Đến hàng đợi" title="Hàng đợi"><ListMusic size={19} /></a>}
              {(typeof navigator.share === "function" || navigator.clipboard) && <details className="song-detail__more">
                <summary className="song-detail__icon-button" aria-label="Tùy chọn bài hát"><Ellipsis size={21} /></summary>
                <div>
                  {typeof navigator.share === "function" && <button type="button" onClick={() => void shareSong() }><Share2 size={15} /> Chia sẻ</button>}
                  {navigator.clipboard && <button type="button" onClick={() => void shareSong(true)}>Sao chép liên kết</button>}
                </div>
              </details>}
            </div>
          </div>
          {!audio && <p className="song-detail__unavailable">Bài hát chưa có tệp âm thanh.</p>}
          {active && player.error && <p role="alert" className="song-detail__unavailable">{player.error}</p>}
          {!active && player.song && <p className="song-detail__other-track">Trong trình phát <Link to={`/songs/${encodeURIComponent(player.song._id)}`}>{player.song.title}</Link></p>}
          <span role="status" className="song-detail__share-status">{shared?.id === song._id && shared.message}</span>
        </div>
      </div>
    </section>

    {(values.length > 0 || currentUser) && <section ref={metadata} className="song-detail__metadata" aria-label="Thông tin bài hát">
      <dl>{values.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {currentUser && <PersonalListens key={`${song._id}:${currentUser._id ?? currentUser.id}`} songId={song._id} live={live} />}
    </section>}
  </>;
}

function SongDetails({ songId }) {
  const request = useCallback(async (signal) => ({ ...await songApi.getSongById(songId, { signal }), requestedId: songId }), [songId]);
  const { status, response, message, retry } = useSongRequest(request);

  const lyrics = useMemo(() => parseLyrics(response?.data?.lyrics), [response?.data?.lyrics]);
  if (status === "loading") return <p className="song-page__notice" role="status">Đang tải bài hát…</p>;
  if (status !== "ready") return (
    <div className="song-page__notice">
      <h1>{status === "missing" ? "Không tìm thấy bài hát" : "Không thể tải bài hát"}</h1>
      <p role="alert">{message}</p>
      {status === "error" && <button className="song-page__button" type="button" onClick={retry}>Thử lại</button>}
    </div>
  );

  const song = response.data;
  const loadingTrack = response.requestedId !== songId;

  return (
    <div className="song-detail-layout" inert={loadingTrack || undefined} aria-busy={loadingTrack}>
      <SongStudio song={song} hasLyrics={lyrics.kind !== "empty"} />
      {song.description?.trim() && (
        <section className="song-detail__description" aria-labelledby="song-description-heading">
          <h2 id="song-description-heading">Về bài hát</h2>
          <p>{song.description}</p>
        </section>
      )}
      {lyrics.kind !== "empty" && <SongLyrics key={song._id} song={song} lyrics={lyrics} />}
      <ListeningQueue song={song} />
      <ArtistSpotlight key={song._id} song={song} />
      {song.genre?.trim() && <RelatedSongs key={song._id} song={song} />}
      <AlbumTracks key={song._id} song={song} />
    </div>
  );
}

export default function SongDetailsPage() {
  const { songId } = useParams();
  return (
    <main className="song-page song-detail-page">
      <nav className="song-detail__breadcrumb" aria-label="Đường dẫn">
        <Link className="song-page__back" to="/songs"><ArrowLeft size={17} aria-hidden="true" /> Thư viện âm nhạc</Link>
        <span aria-current="page">Phòng nghe</span>
      </nav>
      <SongDetails songId={songId} />
    </main>
  );
}
