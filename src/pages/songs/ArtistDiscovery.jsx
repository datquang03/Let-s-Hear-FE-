import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Pause, Play, Search } from "lucide-react";
import ArtistAvatar from "../../components/ArtistAvatar";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import artistApi from "../../services/artistApi";
import songApi from "../../services/songApi";
import { getMediaUrl } from "../../utils/mediaUrl";
import { useArtworkPalette } from "./albumData";
import CompactTracks from "./CompactTracks";
import useSongRequest from "./useSongRequest";
import "./artist-discovery.css";

const pageSize = 24;
const profile = artist => "/artists/" + encodeURIComponent(artist._id);
const countText = n => n == null ? "Khám phá" : n.toLocaleString("vi-VN") + " bài hát";
const normalize = text => text.trim().toLocaleLowerCase("vi").normalize("NFD").replace(/\p{M}/gu,"").replaceAll("đ","d");

// The directory endpoint has no pagination. /songs/artists embeds every track.
let directory;
async function loadDirectory(signal) {
  if (directory?.until > Date.now()) return directory.result;
  const result = await artistApi.list(signal);
  if (!signal.aborted) directory = { result, until: Date.now()+60000 };
  return result;
}

const previews = new Map();
async function preview(id, signal) {
  const cached = previews.get(id);
  if (cached?.until > Date.now()) return cached.result;
  const result = await songApi.getSongsByArtist(id, { page:1, limit:5 }, { signal });
  if (!signal.aborted) {
    previews.delete(id);
    previews.set(id, { result, until:Date.now()+60000 });
    if (previews.size > 24) previews.delete(previews.keys().next().value);
  }
  return result;
}

function Notice({ result }) {
  return <div className="discovery-notice"><p role="alert">{result.message}</p>
    <button onClick={result.retry}>Thử lại</button></div>;
}

function useGroupSize() {
  const size = () => window.innerWidth <= 700 ? 3 : window.innerWidth <= 1024 ? 4 : 5;
  const [limit,setLimit] = useState(size);
  useEffect(() => {
    const resize = () => setLimit(size());
    window.addEventListener("resize",resize);
    return () => window.removeEventListener("resize",resize);
  },[]);
  return limit;
}

function TrackRegion({ loading, children }) {
  const content = useRef(null);
  const [height,setHeight] = useState(null);
  useEffect(() => {
    if (loading) return;
    const observer = new ResizeObserver(([entry]) => setHeight(entry.contentRect.height));
    observer.observe(content.current);
    return () => observer.disconnect();
  },[loading]);
  return <div className="discovery-region" style={{height:height ?? "auto"}}>
    <div ref={content}>{children}</div>
  </div>;
}

function Showcase({ artists }) {
  const player = useMusicPlayer();
  const reduced = useReducedMotion();
  const panel = useId();
  const limit = useGroupSize();
  const [chosen, choose] = useState(artists[0]._id);
  const index = Math.max(0,artists.findIndex(a => a._id === chosen));
  const active = artists[index];
  const start = index - index % limit;
  const visible = artists.slice(start,start+limit);
  const id = active._id;
  const url = getMediaUrl(active.avatar);
  const stage = useRef(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNear(true);
        observer.disconnect();
      }
    }, { rootMargin: "300px" });
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);
  const palette = useArtworkPalette(near ? url : null);
  const request = useCallback(signal => preview(id,signal),[id]);
  const result = useSongRequest(request);
  const loading = result.pending || result.status === "loading";
  const response = loading ? null : result.response;
  const songs = response?.data.slice(0,5) ?? [];
  const count = response?.pagination?.total ?? active.songCount ?? previews.get(id)?.result.pagination?.total;
  const current = songs.some(s => s._id === player.song?._id);
  const playing = current && player.playing;
  const Icon = playing ? Pause : Play;
  const duration = reduced ? 0 : .7;
  const step = reduced ? 0 : .18;
  return <div className="discovery-body" style={{"--tint":palette.accent,"--wash":palette.secondary}}>
    <div className="discovery-layout" data-solo={artists.length === 1}>
      <article ref={stage} className="discovery-scene" id={panel}>
        <AnimatePresence initial={false}>
          <motion.div className="discovery-image" key={id} initial={{opacity:0,scale:reduced?1:1.04}}
            animate={{opacity:1,scale:1}} exit={{opacity:0}} transition={{duration}}>
            {url && <img loading="lazy" src={url} alt="" onError={e => e.currentTarget.hidden = true}/>}
          </motion.div>
        </AnimatePresence>
        <div className="discovery-copy">
          <h3 key={id} aria-live="polite" style={{"--name-size":active.name.length > 40 ? "1.65rem" : active.name.length > 22 ? "2.4rem" : "4rem"}}>{active.name}</h3>
          <p key={id+"-count"}>{count != null ? countText(count) : loading ? "Đang tải…" : "Khám phá âm nhạc"}</p>
          <div key={id+"-actions"}>
            <button disabled={!songs.some(s => s.audioFile)} onClick={() => current ? player.toggle() : player.playCollection(songs, undefined, { type: "ARTIST", id, name: active.name })}>
              <Icon size={16} fill="currentColor"/>{playing ? "Tạm dừng" : "Phát nhạc"}
            </button>
            <Link to={profile(active)}>Xem hồ sơ <ArrowUpRight size={16}/></Link>
          </div>
        </div>
      </article>
      {artists.length > 1 && <div className="discovery-list" role="group" aria-label="Chọn nghệ sĩ">
        <LayoutGroup id={panel}>
          {visible.map(a => {
            const selected = a._id === id;
            const total = selected ? count : a.songCount ?? previews.get(a._id)?.result.pagination?.total;
            return <button key={a._id} aria-pressed={selected} aria-controls={panel} onClick={() => choose(a._id)}>
              {selected && <motion.span className="discovery-marker" layoutId="artist" transition={{duration:step*1.8}}/>}
              <ArtistAvatar name={a.name} avatar={a.avatar} loading="lazy"/>
              <span><strong>{a.name}</strong><small>{countText(total)}</small></span>
              <ArrowUpRight size={18}/>
            </button>;
          })}
        </LayoutGroup>
        {artists.length > limit && <nav aria-label="Nhóm nghệ sĩ">
          <span>{start+1} – {start+visible.length} / {artists.length}</span>
          <button aria-label="Nhóm trước" disabled={!start} onClick={() => choose(artists[start-limit]._id)}><ArrowLeft size={17}/></button>
          <button aria-label="Nhóm sau" disabled={start+limit>=artists.length} onClick={() => choose(artists[start+limit]._id)}><ArrowRight size={17}/></button>
        </nav>}
      </div>}
    </div>
    <TrackRegion loading={loading}>
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={id} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:step}}
        className="discovery-tracks" aria-busy={loading}>
        {loading ? <div className="discovery-placeholder" role="status" aria-label="Đang tải bài hát"/> :
          result.status !== "ready" ? <Notice result={result}/> :
          songs.length ? <CompactTracks collection songs={songs} label={"Bài hát của "+active.name}/> :
          <p className="discovery-notice">Nghệ sĩ này chưa có bài hát.</p>}
        {count > 5 && <Link to={profile(active)}>Xem tất cả bài hát của {active.name} <ArrowRight size={16}/></Link>}
      </motion.div>
    </AnimatePresence>
    </TrackRegion>
  </div>;
}

export function ArtistShelf({ history, waiting }) {
  const result = useSongRequest(loadDirectory);
  const artists = useMemo(() => {
    const all = result.response?.data ?? [];
    if (!history) return all;
    const remaining = new Map(all.map(a => [a._id,a]));
    const first = [];
    for (const {song} of [...(history.recentlyPlayed ?? []),...(history.mostPlayed ?? [])]) {
      const id = song?.artistDetails?._id ?? song?.artistId;
      if (remaining.has(id)) first.push(remaining.get(id));
      remaining.delete(id);
    }
    return [...first,...remaining.values()];
  },[history,result.response]);
  return <section className="artist-discovery" aria-labelledby="discovery-title">
    <header>
      <div><p className="discovery-kicker">ARTIST SPOTLIGHT</p>
        <h2 id="discovery-title">Đằng sau những giai điệu.</h2>
        <p>Khám phá những nghệ sĩ tạo nên thế giới âm nhạc của bạn.</p>
      </div>
      <Link to="/artists">Xem tất cả nghệ sĩ <ArrowUpRight size={17}/></Link>
    </header>
    {waiting || result.status === "loading" ? <div className="discovery-layout" role="status" aria-label="Đang tải nghệ sĩ"><i/><i/></div> :
      result.status !== "ready" ? <Notice result={result}/> :
      artists.length ? <Showcase artists={artists}/> : <p>Chưa có nghệ sĩ.</p>}
  </section>;
}

export function ArtistDirectory() {
  const result = useSongRequest(loadDirectory);
  const [params,setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const term = normalize(query);
  const matches = (result.response?.data ?? []).filter(a => normalize(a.name).includes(term));
  const pages = Math.ceil(matches.length/pageSize);
  const page = Math.max(1,Math.min(pages,parseInt(params.get("page"),10)||1));
  const link = page => "?" + new URLSearchParams({q:query,page});
  useEffect(() => { window.scrollTo({top:0,behavior:"instant"}); },[page]);
  return <main className="song-page song-catalog artist-directory">
    <Link to="/songs"><ArrowLeft size={16}/> Khám phá âm nhạc</Link>
    <header><h1>Tất cả nghệ sĩ</h1>
      <label><Search size={18}/><input type="search" aria-label="Tìm nghệ sĩ" placeholder="Tìm nghệ sĩ" value={query}
        onChange={e => setParams(e.target.value ? {q:e.target.value} : {},{replace:true})}/></label>
    </header>
    {result.status === "loading" ? <div className="directory-grid" role="status" aria-label="Đang tải nghệ sĩ">{Array.from({length:12},(_,i)=><i key={i}/>)}</div> :
      result.status !== "ready" ? <Notice result={result}/> :
      matches.length ? <div className="directory-grid">{matches.slice((page-1)*pageSize,page*pageSize).map(a =>
        <Link key={a._id} to={profile(a)}><ArtistAvatar name={a.name} avatar={a.avatar} loading="lazy"/>{a.name}</Link>)}</div> :
      <p>{term ? "Không tìm thấy nghệ sĩ phù hợp." : "Chưa có nghệ sĩ."}</p>}
    {pages > 1 && <nav aria-label="Phân trang nghệ sĩ">
      {page>1 && <Link to={link(page-1)}><ArrowLeft size={16}/> Trang trước</Link>}
      <span>{page} / {pages}</span>
      {page<pages && <Link to={link(page+1)}>Trang sau <ArrowRight size={16}/></Link>}
    </nav>}
  </main>;
}
