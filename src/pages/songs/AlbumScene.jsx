import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Pause, Play, Shuffle } from "lucide-react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import AlbumCover from "../../components/AlbumCover";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import albumApi from "../../services/albumApi";
import { getMediaUrl } from "../../utils/mediaUrl";
import { buildAlbumIndex, loadAlbumTracks } from "./albumData";
import useSongRequest from "./useSongRequest";

gsap.registerPlugin(useGSAP, ScrollTrigger);

function duration(tracks) {
  if (!tracks.length || tracks.some(t => !/^\d+(:[0-5]\d){1,2}$/.test(t.duration))) return "";
  const total = tracks.reduce((sum,t) => sum + t.duration.split(":").reduce((n,v) => n*60 + Number(v), 0), 0);
  return [Math.floor(total/3600) && Math.floor(total/3600)+" giờ",
    Math.floor(total/60)%60 && Math.floor(total/60)%60+" phút", total%60 && total%60+" giây"].filter(Boolean).join(" ");
}

function shuffled(tracks) {
  const list = [...tracks];
  for (let i = list.length-1; i > 0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function tilt(event) {
  if (event.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const el = event.currentTarget;
  const rect = el.getBoundingClientRect();
  const x = (event.clientX-rect.left)/rect.width - .5;
  const y = (event.clientY-rect.top)/rect.height - .5;
  el.style.setProperty("--rx", -y*10+"deg");
  el.style.setProperty("--ry", x*10+"deg");
  el.style.setProperty("--shadow", -x*32+"px");
}

export function AlbumScene({ album, tracks, ready, active, loading }) {
  const player = useMusicPlayer();
  const hero = useRef(null);
  const [sticky, setSticky] = useState(false);
  const src = getMediaUrl(album.coverImage);
  const playing = active && player.playing;
  const Icon = playing ? Pause : Play;
  const playable = tracks.some(t => t.audioFile);
  const label = playing ? "Tạm dừng" : "Phát album";
  const play = () => {
    const ids = new Set(tracks.filter(t => t.audioFile).map(t => t._id));
    const sameQueue = player.queue.length === ids.size && player.queue.every(t => ids.has(t._id));
    if (playing || (active && sameQueue)) player.toggle();
    else player.playCollection(tracks, player.song?._id);
  };
  const metadata = useMemo(() => {
    const genres = new Set(tracks.flatMap(t => t.genres ?? [t.genre]).filter(g => typeof g === "string"));
    return [tracks.length+" bài hát", duration(tracks), ...[...genres].slice(0,2)].filter(Boolean).join("  ·  ");
  }, [tracks]);
  useEffect(() => {
    const nav = document.querySelector(".site-nav");
    let observer;
    function observe() {
      const height = nav?.offsetHeight ?? 72;
      observer?.disconnect();
      observer = new IntersectionObserver(([entry]) => setSticky(entry.boundingClientRect.bottom <= height + 1),
        { rootMargin: "-"+height+"px 0px 0px" });
      observer.observe(hero.current);
    }
    const resize = new ResizeObserver(observe);
    if (nav) resize.observe(nav);
    observe();
    return () => { resize.disconnect(); observer.disconnect(); };
  }, []);
  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const scrollTrigger = { trigger: hero.current, start: "top 100px", end: "bottom top", scrub: true };
      gsap.to(".scene-bg", { y: 90, opacity: .1, ease: "none", scrollTrigger });
      gsap.to(".scene-stage", { y: 34, ease: "none", scrollTrigger });
    });
    return () => media.revert();
  }, { scope: hero });
  return <>
    <header className="scene" ref={hero} data-playing={playing}>
      <div className="scene-bg">{src && <img key={src} src={src} fetchPriority="high" alt="" onError={e => e.currentTarget.hidden = true}/>}</div>
      <div className="scene-stage" onPointerMove={tilt} onPointerLeave={e => {
        for (const name of ["--rx","--ry","--shadow"]) e.currentTarget.style.removeProperty(name);
      }}>
        <div className="scene-tilt">
          <div className="scene-disc"><AlbumCover coverImage={album.coverImage}/></div>
          <div className="scene-art"><AlbumCover coverImage={album.coverImage}/></div>
        </div>
      </div>
      <div className="scene-copy">
        <p className="album-eyebrow">THE ALBUM COLLECTION</p>
        <h1>{album.name}</h1>
        {ready ? <p className="scene-meta">{metadata}</p>
          : loading && <div className="scene-placeholder"/>}
        {playable && <div className="scene-actions">
          <button onClick={play}><Icon size={18} fill="currentColor"/>{label}</button>
          <button onClick={() => player.playCollection(shuffled(tracks))}><Shuffle size={18}/>Shuffle</button>
        </div>}
      </div>
    </header>
    {sticky && <div className="scene-bar">
      <AlbumCover coverImage={album.coverImage}/><div><strong>{album.name}</strong>{ready && <small>{tracks.length} bài hát</small>}</div>
      {playable && <button aria-label={label} onClick={play}><Icon size={18} fill="currentColor"/></button>}
    </div>}
  </>;
}

export function RelatedAlbums({ album, tracks }) {
  const { response } = useSongRequest(loadAlbumTracks);
  const catalog = useSongRequest(albumApi.list);
  const player = useMusicPlayer();
  const related = useMemo(() => {
    const index = buildAlbumIndex(response?.data ?? []);
    const source = buildAlbumIndex(tracks.map(t => ({...t, albumDetails: album}))).get(album._id);
    if (!source) return [];
    return (catalog.response?.data ?? []).flatMap(item => {
      const info = index.get(item._id);
      if (!info || item._id === album._id) return [];
      const score = [...info.artists].filter(a => source.artists.has(a)).length*3 +
        [...info.genres].filter(g => source.genres.has(g)).length;
      return score ? [{item, score, songs: info.tracks}] : [];
    }).sort((a,b) => b.score-a.score).slice(0,12);
  }, [album, tracks, response, catalog.response]);
  if (!related.length) return null;
  return <section className="journey">
    <p className="album-eyebrow">CONTINUE YOUR JOURNEY</p><h2>Cùng một tần số</h2>
    <div>{related.map(({item,songs}) => <article key={item._id}>
      <Link to={"/albums/"+encodeURIComponent(item._id)} state={{preview:item}}>
        <AlbumCover coverImage={item.coverImage}/>{item.name}
      </Link>
      {songs.some(t => t.audioFile) && <button aria-label={"Phát "+item.name} onClick={() => player.playCollection(songs)}><Play size={17} fill="currentColor"/></button>}
    </article>)}</div>
  </section>;
}
