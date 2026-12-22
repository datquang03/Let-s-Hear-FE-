import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Pause, Play, Headphones } from "lucide-react";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import { getMediaUrl } from "../../utils/mediaUrl";
import FavoriteSongButton from "../../components/FavoriteSongButton";
import CardCarousel from "../../components/CardCarousel";
import AlbumCover from "../../components/AlbumCover";
import { usePalette, useSongAtmosphere } from "./useSongAtmosphere";

function Atmosphere({ source }) {
  const [layers, setLayers] = useState([]);

  useEffect(() => {
    const image = new Image();
    image.onload = () => setLayers(old => old.at(-1) === image.src ? old : [...old.slice(-1), image.src]);
    image.onerror = () => {
      image.onerror = null;
      image.src = "/exhibition/universe.jpg";
    };
    image.src = source;
    return () => { image.onload = image.onerror = null; };
  }, [source]);
  return <div className="su-sky" aria-hidden="true">
    {layers.map(url => <div className="su-layer" key={url}><img alt="" src={url}/><img alt="" src={url}/></div>)}
    <div className="su-light"/>
  </div>;
}

export function Universe({ source, children }) {
  const root = useRef(null);
  const { playing, studioRef } = useMusicPlayer();
  useSongAtmosphere(root, playing, studioRef);
  useEffect(() => {
    const node = root.current;
    const sync = () => node.toggleAttribute("data-hidden", document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    const visibility = new IntersectionObserver(entries => {
      entries.forEach(entry => entry.target.toggleAttribute("data-asleep", !entry.isIntersecting));
    });
    const selector = ".ps-hero, .ps-empty, .su-hero, .su-tracks li, .lh-moods button, .lh-card, .su-highlights article";
    function observe(element, add) {
      if (element.nodeType !== 1) return;
      const handle = target => add ? visibility.observe(target) : visibility.unobserve(target);
      if (element.matches(selector)) handle(element);
      element.querySelectorAll(selector).forEach(handle);
    }
    observe(node,true);
    const changes = new MutationObserver(records => records.forEach(record => {
      record.removedNodes.forEach(element => observe(element,false));
      record.addedNodes.forEach(element => observe(element,true));
    }));
    changes.observe(node,{childList:true,subtree:true});
    return () => {
      changes.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange",sync);
    };
  }, []);
  const [preview, setPreview] = useState(null);
  const timer = useRef();
  const art = preview || source;
  const palette = usePalette(art);
  useEffect(() => () => clearTimeout(timer.current), []);
  function reset() {
    clearTimeout(timer.current);
    setPreview(null);
  }
  function hover(event) {
    if (event.pointerType !== "mouse" || !matchMedia("(hover:hover)").matches) return;
    const card = event.target.closest("[data-preview]");
    if (!card) return reset();
    if (card.contains(event.relatedTarget)) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setPreview(getMediaUrl(card.dataset.preview)), 190);
  }
  function tilt(event) {
    if (event.pointerType !== "mouse") return;
    const node = event.target.closest(".su-tilt");
    if (!node || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    const box = node.getBoundingClientRect();
    node.style.setProperty("--x", (event.clientX - box.left) / box.width - .5);
    node.style.setProperty("--y", (event.clientY - box.top) / box.height - .5);
  }
  return <main ref={root} className="lh-library" style={palette}
    onFocus={event => {
      if (!matchMedia("(hover:hover)").matches) return;
      const card = event.target.closest(".ps-card");
      if (card) setPreview(getMediaUrl(card.dataset.preview));
    }}
    onBlur={event => { if (event.target.closest(".ps-card")) reset(); }}
    onPointerOver={hover} onPointerMove={tilt} onPointerLeave={reset} onClick={reset}>
    <Atmosphere source={art}/>
    {children}
  </main>;
}

export function Playback({ source, tracks, song = tracks[0], label = false }) {
  const player = useMusicPlayer();
  if (!song) return null;
  const active = player.song?._id === song._id && player.playing;
  const Icon = active ? Pause : Play;
  return <button className="su-play" disabled={!song.audioFile}
    aria-label={(active ? "Tạm dừng " : "Phát ") + song.title}
    onClick={() => active ? player.toggle() : player.playCollection(tracks, song._id, source)}>
    <Icon size={18} fill="currentColor"/>{label && (active ? "Tạm dừng" : "Phát ngay")}
  </button>;
}

export function Movement({ row }) {
  const change = row?.change;
  if (change === undefined) return null;
  return <span className="su-change" data-direction={Math.sign(change) || 0}>
    {change === null ? "New" : !change ? "—" : (change > 0 ? "↑ " : "↓ ") + Math.abs(change)}
  </span>;
}

export function Spotlight({ source, tracks, chart, period }) {
  const first = tracks[0];
  const row = chart?.[0];
  if (!first) return null;
  return <>
    <section className="su-hero" data-preview={first.coverImage}>
      <div>
        <span className="su-kicker">{chart ? "LET’S HEAR CHARTS" : "YOUR SOUND · DÀNH CHO BẠN"}</span>
        <h1><Link to={"/songs/" + first._id}>{first.title}</Link></h1>
        <p>{first.artist}</p>
        {row && <div className="su-stats"><b>#{row.rank}</b><Movement row={row}/>
          <Headphones size={16}/>{row.plays.toLocaleString("vi-VN")} lượt nghe · {period}</div>}
        <div className="su-actions"><Playback source={source} tracks={tracks} label/><FavoriteSongButton song={first}/>
          <Link aria-label="Chi tiết bài hát" to={"/songs/" + first._id}><ArrowUpRight/></Link></div>
      </div>
      <div className="su-art su-tilt">
        {row && <b aria-hidden="true">{String(row.rank).padStart(2,"0")}</b>}
        <AlbumCover coverImage={first.coverImage}/>
      </div>
    </section>
    {chart && <CardCarousel className="su-highlights" label="Bài hát dẫn đầu" progress>
      {chart.slice(0,3).map((entry,i) => <article className="su-tilt" key={entry.song._id}
        style={{ "--i":i }} data-preview={entry.song.coverImage}>
        <div><AlbumCover coverImage={entry.song.coverImage}/><Playback source={source} tracks={tracks} song={entry.song}/></div>
        <footer><strong>{String(entry.rank).padStart(2,"0")}</strong>
          <Link className="lh-title" to={"/songs/" + entry.song._id}>{entry.song.title}<small>{entry.song.artist}</small></Link>
          <Movement row={entry}/></footer>
      </article>)}
    </CardCarousel>}
  </>;
}

export function Loading({ tab }) {
  const hero = ["trending","picks"].includes(tab);
  return <div className="su-loading" role="status" aria-label="Đang tải">
    {hero && <div className="su-placeholder inside-skeleton"/>}
    {tab !== "picks" && <div className={tab === "explore" ? "lh-moods" : "lh-grid"}>
      {Array.from({length:tab === "explore" ? 8 : 3}, (_,i) => <i className="inside-skeleton" key={i}/>)}
    </div>}
    {(hero || tab === "explore") && <>{[1,2,3].map(id => <i key={id} className="inside-skeleton"/>)}</>}
  </div>;
}
