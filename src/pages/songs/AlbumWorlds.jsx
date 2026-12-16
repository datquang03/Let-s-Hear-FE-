import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowLeft, ArrowRight, ArrowUpRight, Disc3, Pause, Play, Search, X } from "lucide-react";
import AlbumCover from "../../components/AlbumCover";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import songApi from "../../services/songApi";
import { getMediaUrl } from "../../utils/mediaUrl";
import useSongRequest from "./useSongRequest";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const EMPTY_ALBUMS = [];
const number = new Intl.NumberFormat("vi-VN");
const albumPath = id => `/albums/${encodeURIComponent(id)}`;
const searchable = value => String(value ?? "").toLocaleLowerCase("vi").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
const defaultPalette = { accent: "#f1cd82", shade: ".54" };

const moods = [
  { id: "in-love", title: "In Love", description: "Những giai điệu ngọt ngào.", genres: ["romance", "romantic", "love", "bolero"] },
  { id: "late-night", title: "Late Night", description: "Khoảng lặng về đêm.", genres: ["jazz", "blues", "lofi", "lo-fi", "ambient", "soul"] },
  { id: "chill", title: "Chill & Relax", description: "Thả mình theo giai điệu.", genres: ["chill", "lofi", "lo-fi", "acoustic", "ambient", "classical", "jazz"] },
  { id: "energy", title: "Energy Boost", description: "Đánh thức năng lượng.", genres: ["electronic", "rock", "phonk", "dance", "edm", "hiphop", "hip-hop", "rap", "trap"] },
  { id: "nostalgia", title: "Nostalgia", description: "Trở về miền ký ức.", genres: ["nostalgia", "nostalgic", "oldies", "bolero"] },
  { id: "retro", title: "Retro Vibes", description: "Thanh âm vượt thời gian.", genres: ["retro", "disco", "funk", "synthwave", "synth-pop", "city pop", "rock and roll"] },
];

function trackAlbumId(track) {
  return track.albumDetails?._id ?? track.albumId;
}

async function loadAlbumTracks(signal) {
  const tracks = [];
  const first = await songApi.getAllSongs({ page: 1, limit: 100 }, { signal });
  tracks.push(...first.data);
  for (let page = 2; page <= (first.pagination?.pages ?? 1); page += 1) {
    const response = await songApi.getAllSongs({ page, limit: 100 }, { signal });
    tracks.push(...response.data);
  }
  return { data: tracks };
}

function buildAlbumIndex(tracks) {
  const index = new Map();
  for (const track of tracks) {
    const id = trackAlbumId(track);
    if (!id) continue;
    const entry = index.get(id) ?? { tracks: [], genres: new Set(), artists: new Set() };
    entry.tracks.push(track);
    const genres = Array.isArray(track.genres) ? track.genres : [track.genre];
    for (const genre of genres) if (typeof genre === "string" && genre.trim()) entry.genres.add(genre.trim());
    const artist = track.artistDetails?.name ?? track.artist;
    if (typeof artist === "string" && artist.trim()) entry.artists.add(artist.trim());
    index.set(id, entry);
  }
  return index;
}

function useArtworkPalette(src) {
  const [sample, setSample] = useState(null);
  useEffect(() => {
    if (!src) return undefined;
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
        const brightness = (red * 299 + green * 587 + blue * 114) / 1000;
        const lift = channel => Math.round(channel + (255 - channel) * .32);
        setSample({ src, palette: {
          accent: `rgb(${lift(red)} ${lift(green)} ${lift(blue)})`,
          shade: String(.4 + brightness / 255 * .3),
        } });
      } catch {
        if (!cancelled) setSample({ src, palette: defaultPalette });
      }
    };
    image.onerror = () => {
      if (!cancelled) setSample({ src, palette: defaultPalette });
    };
    image.src = src;
    return () => {
      cancelled = true;
      image.onload = null;
      image.onerror = null;
    };
  }, [src]);
  return src ? sample?.palette ?? defaultPalette : defaultPalette;
}

function useWorldBackground(album, src) {
  const [world, setWorld] = useState({ current: null, previous: null });
  const albumId = album?._id;
  useEffect(() => {
    if (!albumId) return undefined;
    let cancelled = false;
    const show = nextSrc => {
      if (cancelled) return;
      setWorld(previous => previous.current?.id === albumId ? previous : {
        current: { id: albumId, src: nextSrc },
        previous: previous.current,
      });
    };
    if (!src) {
      show(null);
      return () => { cancelled = true; };
    }
    const image = new Image();
    image.onload = () => show(src);
    image.onerror = () => show(null);
    image.src = src;
    if (image.complete) show(image.naturalWidth > 0 ? src : null);
    return () => {
      cancelled = true;
      image.onload = null;
      image.onerror = null;
    };
  }, [albumId, src]);

  const currentId = world.current?.id;
  const previousId = world.previous?.id;
  useEffect(() => {
    if (!previousId) return undefined;
    const timer = window.setTimeout(() => {
      setWorld(previous => previous.current?.id === currentId ? { ...previous, previous: null } : previous);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [currentId, previousId]);
  return world;
}

function albumMetadata(album, index) {
  const entry = index.get(album._id);
  const artists = [...(entry?.artists ?? [])];
  if (!artists.length) {
    const artist = album.artistDetails?.name ?? album.artist;
    if (typeof artist === "string" && artist.trim()) artists.push(artist.trim());
  }
  const genres = [...(entry?.genres ?? [])];
  if (!genres.length && typeof album.genre === "string" && album.genre.trim()) genres.push(album.genre.trim());
  return { tracks: entry?.tracks ?? [], artists, genres };
}

function matchesMood(album, entry, mood) {
  const genres = new Set(entry?.genres ?? []);
  const albumGenres = Array.isArray(album.genres) ? album.genres : [album.genre];
  for (const genre of albumGenres) if (typeof genre === "string" && genre.trim()) genres.add(genre.trim());
  if (!genres.size) return false;
  return [...genres].some(genre => {
    const value = searchable(genre);
    return mood.genres.some(candidate => value.includes(searchable(candidate)));
  });
}

function AlbumWorldHero({ albums, index, search, onSearch, catalogStatus, catalogMessage, retryCatalog }) {
  const root = useRef(null);
  const pointer = useRef(null);
  const swipedAt = useRef(-Infinity);
  const [position, setPosition] = useState(0);
  const player = useMusicPlayer();
  const currentIndex = albums.length ? Math.min(position, albums.length - 1) : 0;
  const album = albums[currentIndex];
  const cover = getMediaUrl(album?.coverImage);
  const palette = useArtworkPalette(cover);
  const world = useWorldBackground(album, cover);
  const metadata = album ? albumMetadata(album, index) : { tracks: [], artists: [], genres: [] };
  const playerAlbumId = player.song?.albumDetails?._id ?? player.song?.albumId;
  const albumPlaying = Boolean(album && player.playing && playerAlbumId === album._id);
  const playable = metadata.tracks.some(track => track.audioFile);
  const backdrops = album && world.current?.id === album._id ? [world.previous, world.current] : [world.current];

  useEffect(() => {
    if (albums.length < 2) return undefined;
    const images = [];
    for (const offset of [-2, -1, 1, 2]) {
      const neighbor = albums[(currentIndex + offset + albums.length) % albums.length];
      const src = getMediaUrl(neighbor?.coverImage);
      if (!src || images.some(image => image.src === src)) continue;
      const image = new Image();
      image.src = src;
      images.push(image);
    }
    return () => {
      for (const image of images) {
        image.onload = null;
        image.onerror = null;
      }
    };
  }, [albums, currentIndex]);

  useGSAP(() => {
    if (!album) return undefined;
    const motion = gsap.matchMedia();
    motion.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.from(".album-world__title-reveal", {
        clipPath: "inset(0 100% 0 0)", y: 12, duration: .78, ease: "power3.out", clearProps: "clipPath,transform",
      });
      gsap.from(".album-world__metadata, .album-world__actions", {
        autoAlpha: 0, y: 12, duration: .48, stagger: .11, delay: .12, ease: "power2.out", clearProps: "opacity,transform,visibility",
      });
      gsap.to(".album-world__backgrounds", {
        yPercent: 8, ease: "none",
        scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true },
      });
      gsap.to(".album-world__flow", {
        scale: .88, opacity: .76, ease: "none",
        scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true },
      });
    });
    return () => motion.revert();
  }, { scope: root, dependencies: [album?._id], revertOnUpdate: true });

  function step(direction) {
    if (albums.length > 1) setPosition((currentIndex + direction + albums.length) % albums.length);
  }
  function handlePointerUp(event) {
    const start = pointer.current;
    pointer.current = null;
    if (!start || start.id !== event.pointerId) return;
    const dx = start.x - event.clientX;
    const dy = start.y - event.clientY;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) {
      swipedAt.current = performance.now();
      step(Math.sign(dx));
    }
  }
  function onClickCapture(event) {
    if (event.detail > 0 && performance.now() - swipedAt.current < 400) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  return <section ref={root} className="album-world" aria-label="Khám phá thế giới album"
    style={{ "--world-accent": palette.accent, "--world-shade": palette.shade }}>
    <div className="album-world__backgrounds" aria-hidden="true">
      {backdrops.filter(scene => scene?.src).map(scene => <div className={`album-world__backdrop${scene === world.current ? " is-current" : ""}`} key={scene.id}>
        <img className="album-world__art" src={scene.src} alt="" />
        <img className="album-world__ambient" src={scene.src} alt="" />
      </div>)}
    </div>
    <div className="album-world__shade" aria-hidden="true" />
    <div className="album-world__grain" aria-hidden="true" />
    <div className="album-world__inner">
      <header className="album-world__top">
        <div className="album-world__heading">
          <p className="album-eyebrow">LET’S HEAR / IMMERSIVE ALBUM WORLDS</p>
          <h1>Thế giới album</h1>
        </div>
        <div className="album-world__tools">
          <div className="album-world__search" role="search" aria-label="Tìm album">
            <Search size={18} aria-hidden="true" />
            <input type="search" aria-label="Tìm album" placeholder="Tìm theo tên, nghệ sĩ hoặc thể loại" value={search}
              onChange={event => onSearch(event.target.value)} />
            {search && <button type="button" aria-label="Xóa tìm kiếm" onClick={() => onSearch("")}><X size={17} aria-hidden="true" /></button>}
          </div>
          <Link className="album-text-link" to="/songs">Thư viện bài hát <ArrowUpRight size={16} aria-hidden="true" /></Link>
        </div>
      </header>

      {album ? <div className="album-world__body">
        <div className="album-world__copy">
          <p className="album-world__overline">ĐANG KHÁM PHÁ · {String(currentIndex + 1).padStart(2, "0")} / {String(albums.length).padStart(2, "0")}</p>
          <h2 className="album-world__title-reveal" key={album._id}>{album.name}</h2>
          {(metadata.artists.length > 0 || metadata.genres.length > 0 || metadata.tracks.length > 0) && <div className="album-world__metadata">
            {metadata.artists.length > 0 && <span>{metadata.artists.slice(0, 2).join(" · ")}</span>}
            {metadata.tracks.length > 0 && <span>{number.format(metadata.tracks.length)} bài hát</span>}
            {metadata.genres.length > 0 && <span>{metadata.genres.slice(0, 3).join(" · ")}</span>}
          </div>}
          <div className="album-world__actions">
            <button type="button" className="album-action" disabled={!playable}
              title={!playable ? "Chưa có bài hát có thể phát trong album này" : undefined}
              onClick={() => albumPlaying ? player.toggle() : player.playCollection(metadata.tracks)}>
              {albumPlaying ? <Pause size={18} fill="currentColor" aria-hidden="true" /> : <Play size={18} fill="currentColor" aria-hidden="true" />}
              {albumPlaying ? "Tạm dừng album" : "Phát album"}
            </button>
            <Link className="album-world__explore" to={albumPath(album._id)}>Khám phá album <ArrowUpRight size={17} aria-hidden="true" /></Link>
          </div>
          <div className="album-world__navigation" role="group" aria-label="Chuyển album">
            <button type="button" onClick={() => step(-1)} disabled={albums.length < 2} aria-label="Album trước"><ArrowLeft size={18} aria-hidden="true" /></button>
            <span aria-live="polite">{currentIndex + 1} <i>/</i> {albums.length}</span>
            <button type="button" onClick={() => step(1)} disabled={albums.length < 2} aria-label="Album tiếp theo"><ArrowRight size={18} aria-hidden="true" /></button>
          </div>
        </div>
        <div className="album-world__flow" tabIndex={0} role="group" aria-label="Cover flow album. Dùng phím mũi tên để chuyển album."
          onKeyDown={event => {
            if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
            event.preventDefault();
            step(event.key === "ArrowLeft" ? -1 : 1);
          }}
          onPointerDown={event => {
            if (event.isPrimary) pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
          }}
          onPointerUp={handlePointerUp} onPointerCancel={() => { pointer.current = null; }} onClickCapture={onClickCapture}
          onDragStart={event => event.preventDefault()}>
          {albums.map((item, itemIndex) => {
            const direct = itemIndex - currentIndex;
            const offset = direct > albums.length / 2 ? direct - albums.length
              : direct < -albums.length / 2 ? direct + albums.length : direct;
            if (Math.abs(offset) > 2) return null;
            const distance = Math.abs(offset);
            const style = {
              "--cover-x": `${offset * 18}vw`,
              "--cover-z": `${distance * -72}px`,
              "--cover-turn": `${offset * -15}deg`,
              "--cover-scale": String(Math.max(.68, 1 - distance * .13)),
              "--cover-light": String(Math.max(.58, 1 - distance * .17)),
              "--cover-layer": String(5 - distance),
            };
            const coverClass = `album-world__cover${offset === 0 ? " is-active" : ""}`;
            return offset === 0
              ? <Link key={item._id} className={coverClass} to={albumPath(item._id)} style={style} aria-label={`Khám phá album ${item.name}`}>
                <AlbumCover coverImage={item.coverImage} />
              </Link>
              : <button key={item._id} type="button" className={coverClass} style={style} onClick={() => setPosition(itemIndex)}
                aria-label={`Chọn album ${item.name}`}>
                <AlbumCover coverImage={item.coverImage} />
              </button>;
          })}
          {!album.coverImage && <div className="album-world__cover-placeholder"><Disc3 size={66} aria-hidden="true" /></div>}
        </div>
      </div> : catalogStatus === "loading" ? <p className="album-world__loading" role="status">Đang mở những thế giới album…</p>
        : catalogStatus === "error" || catalogStatus === "missing" ? <div className="album-world__empty">
          <Disc3 size={36} aria-hidden="true" /><p role="alert">{catalogMessage}</p>
          <button type="button" className="album-action" onClick={retryCatalog}>Thử lại</button>
        </div> : <div className="album-world__empty">
          <Disc3 size={36} aria-hidden="true" />
          <p>Thư viện chưa có album để khám phá.</p>
          <Link className="album-world__explore" to="/songs">Khám phá bài hát <ArrowUpRight size={17} aria-hidden="true" /></Link>
        </div>}
    </div>
  </section>;
}

function AlbumResults({ albums, index, query, title = "Kết quả tìm kiếm" }) {
  const needle = searchable(query.trim());
  const results = albums.filter(album => {
    const metadata = albumMetadata(album, index);
    return searchable([album.name, ...metadata.artists, ...metadata.genres].join(" ")).includes(needle);
  });
  return <section className="album-world__results" aria-labelledby="album-world-results-heading">
    <header className="album-world__section-heading">
      <div><p className="album-eyebrow">THƯ VIỆN</p><h2 id="album-world-results-heading">{title}</h2></div>
      <p role="status">{number.format(results.length)} album</p>
    </header>
    {results.length ? <ul className="album-world__grid">{results.map(album => <li key={album._id}>
      <Link className="album-world__result" to={albumPath(album._id)}>
        <AlbumCover coverImage={album.coverImage} />
        <span><strong>{album.name}</strong>{albumMetadata(album, index).artists[0] && <small>{albumMetadata(album, index).artists[0]}</small>}</span>
        <ArrowUpRight size={18} aria-hidden="true" />
      </Link>
    </li>)}</ul> : <div className="album-world__empty-results">
      <Search size={24} aria-hidden="true" /><p>Không tìm thấy album phù hợp.</p>
      <span>Thử tên album, nghệ sĩ hoặc thể loại khác.</span>
    </div>}
  </section>;
}

function MoodDiscovery({ albums, index, trackStatus, trackMessage, retryTracks }) {
  const root = useRef(null);
  const [selected, setSelected] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const selectedMood = moods.find(mood => mood.id === selected);
  const matched = useMemo(() => selectedMood ? albums.filter(album => matchesMood(album, index.get(album._id), selectedMood)) : [],
    [albums, index, selectedMood]);
  const artworkFor = mood => {
    const first = albums.find(album => matchesMood(album, index.get(album._id), mood));
    return getMediaUrl(first?.coverImage);
  };

  useGSAP(() => {
    if (!selectedMood) return undefined;
    const motion = gsap.matchMedia();
    motion.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.from(".album-world__recommendations", { height: 0, opacity: 0, duration: .48, ease: "power2.out", clearProps: "height,opacity" });
      if (matched.length) gsap.from(".album-world__recommendation-item", {
        autoAlpha: 0, y: 18, stagger: .075, duration: .42, ease: "power2.out", clearProps: "opacity,transform,visibility",
      });
    });
    return () => motion.revert();
  }, { scope: root, dependencies: [selected, matched.length], revertOnUpdate: true });

  return <section ref={root} className="album-world__discovery" aria-labelledby="album-world-mood-title">
    <header className="album-world__section-heading album-world__mood-heading">
      <div><p className="album-eyebrow">FIND YOUR FREQUENCY</p><h2 id="album-world-mood-title">Hôm nay bạn cảm thấy thế nào?</h2>
        <p>Tìm một album phù hợp với cảm xúc của bạn.</p></div>
      <button type="button" className="album-world__all-toggle" aria-expanded={showAll} onClick={() => setShowAll(value => !value)}>
        {showAll ? "Thu gọn thư viện" : "Xem toàn bộ album"} <ArrowUpRight size={16} aria-hidden="true" />
      </button>
    </header>
    <ul className="album-world__moods">{moods.map(mood => {
      const matching = albums.filter(album => matchesMood(album, index.get(album._id), mood));
      const artwork = trackStatus === "ready" ? artworkFor(mood) : null;
      return <li key={mood.id}>
        <button type="button" className="album-world__mood" data-mood={mood.id} data-selected={selected === mood.id}
          aria-expanded={selected === mood.id} onClick={() => {
            setSelected(current => current === mood.id ? null : mood.id);
            setShowAll(false);
          }}>
          {artwork && <img src={artwork} alt="" loading="lazy" onError={event => { event.currentTarget.hidden = true; }} />}
          <span className="album-world__mood-copy"><strong>{mood.title}</strong><small>{mood.description}</small>
                <span className="album-world__mood-count">{trackStatus === "ready" ? `${number.format(matching.length)} album phù hợp`
                  : trackStatus === "error" || trackStatus === "missing" ? "Chưa thể phân loại" : "Đang dò thể loại"}</span></span>
          <ArrowUpRight size={19} aria-hidden="true" />
        </button>
      </li>;
    })}</ul>

    {(trackStatus === "error" || trackStatus === "missing") && <div className="album-world__status">
      <p role="alert">{trackMessage}</p><button type="button" onClick={retryTracks}>Thử lại</button>
    </div>}

    {selectedMood && <section className="album-world__recommendations" aria-labelledby="album-world-recommendations-title">
      <header><div><p className="album-eyebrow">MOOD DISCOVERY</p><h3 id="album-world-recommendations-title">{selectedMood.title} <span>— {selectedMood.description}</span></h3></div>
        <button type="button" aria-label="Đóng gợi ý" onClick={() => setSelected(null)}><X size={19} aria-hidden="true" /></button>
      </header>
      {trackStatus === "loading" && <p className="album-world__status" role="status">Đang phân tích thể loại từ bài hát…</p>}
      {trackStatus === "ready" && (matched.length ? <ul className="album-world__grid">{matched.map(album => <li className="album-world__recommendation-item" key={album._id}>
        <Link className="album-world__result" to={albumPath(album._id)}>
          <AlbumCover coverImage={album.coverImage} />
          <span><strong>{album.name}</strong><small>{[...index.get(album._id).genres].join(" · ")}</small></span>
          <ArrowUpRight size={18} aria-hidden="true" />
        </Link>
      </li>)}</ul> : <div className="album-world__empty-results">
        <Disc3 size={25} aria-hidden="true" /><p>Chưa có album phù hợp với mood này.</p>
        <span>Chọn một tần số khác để tiếp tục khám phá.</span>
      </div>)}
    </section>}

    {showAll && <AlbumResults albums={albums} index={index} query="" title="Tất cả album" />}
  </section>;
}

export default function AlbumWorlds({ albums = EMPTY_ALBUMS, query = "", onSearch, catalogStatus, catalogMessage, retryCatalog }) {
  const trackRequest = useMemo(() => signal => albums.length ? loadAlbumTracks(signal) : Promise.resolve({ data: [] }), [albums]);
  const { status, response, message, retry, pending } = useSongRequest(trackRequest);
  const tracks = response?.data ?? EMPTY_ALBUMS;
  const index = useMemo(() => buildAlbumIndex(tracks), [tracks]);
  const search = searchable(query.trim());

  return <>
    <AlbumWorldHero albums={albums} index={index} search={query} onSearch={onSearch}
      catalogStatus={catalogStatus} catalogMessage={catalogMessage} retryCatalog={retryCatalog} />
    {catalogStatus === "ready" && albums.length > 0 && (search
      ? <AlbumResults albums={albums} index={index} query={query} />
      : <MoodDiscovery albums={albums} index={index} trackStatus={pending ? "loading" : status} trackMessage={message} retryTracks={retry} />)}
  </>;
}
