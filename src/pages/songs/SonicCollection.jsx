import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, Grid2X2, List, LoaderCircle, Pause, Play, Search, SlidersHorizontal, X } from "lucide-react";
import AlbumCover from "../../components/AlbumCover";
import FavoriteSongButton from "../../components/FavoriteSongButton";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import { getMediaUrl } from "../../utils/mediaUrl";
import songApi from "../../services/songApi";
import useSongRequest from "./useSongRequest";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "./sonic-collection.css";

const limit = 12;
const cache = new Map();
const labels = { q:"Từ khóa", genre:"Thể loại", artist:"Nghệ sĩ", releaseDate:"Ngày phát hành" };
const orders = { default:"Mặc định", latest:"Mới nhất", plays:"Nhiều lượt nghe" };
const clean = value => (value ?? "").trim().normalize("NFC");
const formatDate = date => date.split("-").reverse().join("/");
const dateOf = song => Date.parse(song.releaseDate ?? song.createdAt) || 0;

async function loadPage(key, signal) {
  const cached = cache.get(key);
  if (cached?.until > Date.now()) return cached.result;
  const { page, releaseDate, ...filters } = JSON.parse(key);
  const options = {page,limit};
  const result = await (releaseDate ? songApi.getSongsByReleaseDate(releaseDate,options,{signal})
    : Object.keys(filters).length ? songApi.searchSongs({...options,...filters},{signal})
    : songApi.getAllSongs(options,{signal}));
  if (!signal.aborted) {
    cache.delete(key);
    cache.set(key,{result,until:Date.now()+30000});
    if (cache.size > 20) cache.delete(cache.keys().next().value);
  }
  return result;
}

function Sort({ order, change }) {
  return <label className="sc-sort">Sắp xếp trang này
    <select name="sort" value={order} onChange={e => change(e.target.value)}>
      {Object.entries(orders).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
    </select>
  </label>;
}

function Filters({ filters, order, apply, close }) {
  const dialog = useRef(null);
  const [sort,setSort] = useState(order);
  const [byDate,setByDate] = useState(Boolean(filters.releaseDate));
  const [year,month,day] = (filters.releaseDate || "").split("-");
  const [y,setYear] = useState(year || "");
  const [m,setMonth] = useState(month || "");
  const days = y && m ? new Date(Number(y),Number(m),0).getDate() : 31;
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  },[]);
  function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const values = byDate ? {q:"",genre:"",artist:"",releaseDate:[y,m,fields.get("day")].join("-")}
      : {releaseDate:"",genre:fields.get("genre"),artist:fields.get("artist")};
    apply({...values,sort});
    close();
  }
  return <dialog ref={dialog} className="sc-panel" aria-label="Bộ lọc" onCancel={close}
    onClick={e => { if (e.target === dialog.current) close(); }}>
    <form onSubmit={submit}>
      <header><h2>Bộ lọc</h2><button type="button" onClick={close} aria-label="Đóng"><X/></button></header>
      <label>Thể loại<input name="genre" maxLength={100} disabled={byDate} defaultValue={filters.genre} placeholder="Nhập thể loại"/></label>
      <label>Nghệ sĩ<input name="artist" maxLength={100} disabled={byDate} defaultValue={filters.artist} placeholder="Nhập tên nghệ sĩ"/></label>
      <label className="sc-check"><input type="checkbox" checked={byDate} onChange={e=>setByDate(e.target.checked)}/>Ngày phát hành</label>
      {byDate && <>
        <small>Lọc theo ngày sẽ thay thế từ khóa, thể loại và nghệ sĩ.</small>
        <div className="sc-date">
          <select name="day" aria-label="Ngày" defaultValue={day || ""} required><option value="">Ngày</option>
            {Array.from({length:days},(_,i)=><option key={i}>{String(i+1).padStart(2,"0")}</option>)}
          </select>
          <select aria-label="Tháng" value={m} onChange={e=>setMonth(e.target.value)} required><option value="">Tháng</option>
            {Array.from({length:12},(_,i)=><option key={i}>{String(i+1).padStart(2,"0")}</option>)}
          </select>
          <input aria-label="Năm" inputMode="numeric" placeholder="Năm" pattern="[0-9]{4}" maxLength={4} required value={y} onChange={e=>setYear(e.target.value)}/>
        </div>
      </>}
      <Sort order={sort} change={setSort}/>
      <footer><button type="button" onClick={()=>{apply({q:"",artist:"",genre:"",releaseDate:"",sort:""});close()}}>Đặt lại</button>
        <button type="submit">Áp dụng</button></footer>
    </form>
  </dialog>;
}

function SongTile({ song, index, reduced }) {
  const player = useMusicPlayer();
  const active = player.song?._id === song._id;
  const playing = active && player.playing;
  const Icon = playing ? Pause : Play;
  const title = clean(song.title);
  const cover = getMediaUrl(song.coverImage);
  const artist = clean(song.artistDetails?.name ?? song.artist);
  const artistId = song.artistDetails?._id ?? song.artistId;
  const to = "/songs/"+encodeURIComponent(song._id);
  return <motion.article layout={reduced ? false : "position"} transition={{duration:.3}}
    data-playing={playing} style={{"--i":index}}>
    <div className="sc-cover">
      {cover && <img className="sc-glow" loading="lazy" src={cover} alt="" onError={e=>e.currentTarget.hidden=true}/>}
      <Link to={to} aria-label={"Mở "+title}><AlbumCover coverImage={song.coverImage}/></Link>
      {playing && <span className="sc-bars" aria-label="Đang phát"><i/><i/><i/><i/></span>}
    </div>
    <div className="sc-details">
      <h3><Link to={to}>{title}</Link></h3>
      {artistId ? <Link to={"/artists/"+encodeURIComponent(artistId)}>{artist}</Link> : <span>{artist}</span>}
    </div>
    <span className="sc-time">{song.duration}</span>
    <div className="sc-favorite"><FavoriteSongButton song={song}/></div>
    {song.audioFile && <button className="sc-play" aria-label={(playing?"Tạm dừng ":"Phát ")+title}
      onClick={()=>active ? player.toggle() : player.playSong(song)}><Icon size={18} fill="currentColor"/></button>}
  </motion.article>;
}

function Pagination({ page, pages, go }) {
  const start = Math.max(1, Math.min(page-1,pages-2));
  return <nav className="sc-pages" aria-label="Phân trang bài hát">
    <button aria-label="Trang trước" disabled={page<=1} onClick={()=>go(page-1)}><ArrowLeft size={16}/><span>Trước</span></button>
    {Array.from({length:Math.min(3,pages)},(_,i)=>start+i).map(n=>
      <button key={n} aria-current={page===n?"page":undefined} onClick={()=>go(n)}>{n}</button>)}
    <button aria-label="Trang sau" disabled={page>=pages} onClick={()=>go(page+1)}><span>Sau</span><ArrowRight size={16}/></button>
  </nav>;
}

export default function SonicCollection({ page, order }) {
  const [params,setParams] = useSearchParams();
  const filters = Object.fromEntries(Object.keys(labels).map(k=>[k,clean(params.get(k))]).filter(([,v])=>v));
  const [draft,setDraft] = useState(null);
  const text = draft?.source === params ? draft.value : filters.q ?? "";
  const [panel,setPanel] = useState(false);
  const [genres,setGenres] = useState([]);
  const input = useRef(null);
  const reduced = useReducedMotion();
  const list = params.get("layout")==="list";
  const key = JSON.stringify({page,...filters});
  const request = useCallback(async signal=>{
    const response = await loadPage(key,signal);
    if (!signal.aborted) {
      const names = response.data.map(s=>clean(s.genre)).filter(Boolean);
      setGenres(old=>[...new Set([...old,...names])].slice(0,5));
    }
    return response;
  },[key,setGenres]);
  const result = useSongRequest(request);
  const busy = result.pending || result.status==="loading" || clean(text)!==(filters.q ?? "");
  const response = busy ? null : result.response;
  const songs = [...(response?.data ?? [])];
  if (order==="plays") songs.sort((a,b)=>(b.totalListens??0)-(a.totalListens??0));
  if (order==="latest") songs.sort((a,b)=>dateOf(b)-dateOf(a));
  const pagination = response?.pagination;

  const change = useCallback((patch,replace=false) => {
    const next = new URLSearchParams(params);
    next.set("view","all");
    if (!("layout" in patch)) next.delete("page");
    for (const [k,v] of Object.entries(patch)) {
      const value = clean(String(v));
      if (!value || (k==="sort" && value==="default") || (k==="page" && value==="1")) next.delete(k);
      else next.set(k,value);
    }
    setParams(next,{replace,preventScrollReset:true});
  },[params,setParams]);

  useEffect(()=>{
    function shortcut(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==="k" && !panel) {
        e.preventDefault();
        input.current.focus();
        input.current.select();
      }
    }
    window.addEventListener("keydown",shortcut);
    return ()=>window.removeEventListener("keydown",shortcut);
  },[panel]);
  useEffect(()=>{
    if (clean(text)===(filters.q ?? "")) return;
    const timer = setTimeout(()=>change({q:text,releaseDate:""},true),350);
    return ()=>clearTimeout(timer);
  },[text,filters.q,change]);


  function go(n) {
    if (page===n) return;
    change({page:n});
    window.scrollTo({top:0,behavior:reduced?"instant":"smooth"});
  }
  return <main className="sonic" lang="vi">
    <div className="sc-shell">
      <header className="sc-intro">
        <div><p>LET’S HEAR / THE COLLECTION</p><h1>Thế giới âm thanh.</h1>
          <span>Mọi giai điệu, mọi cảm xúc, trong một không gian.</span></div>
        <Link to="/songs"><ArrowLeft size={16}/> Khám phá</Link>
      </header>
      <form role="search" className="sc-search" onSubmit={e=>{e.preventDefault();change({q:text,releaseDate:""})}}>
        <Search size={22}/><input ref={input} aria-label="Tìm kiếm bài hát" placeholder="Tìm bài hát, nghệ sĩ hoặc album…" maxLength={100}
          value={text} onChange={e=>setDraft({source:params,value:e.target.value})}/>
        {busy && <LoaderCircle className="sc-spin" size={18} aria-label="Đang tải"/>}
        {text ? <button type="button" aria-label="Xóa tìm kiếm" onClick={()=>{setDraft(null);change({q:""})}}><X size={18}/></button> : <kbd>Ctrl / ⌘ K</kbd>}
      </form>
      <div className="sc-tools">
        <button onClick={()=>setPanel(true)} aria-haspopup="dialog"><SlidersHorizontal size={16}/>Bộ lọc</button>
        {genres.map(g=><button key={g} aria-pressed={filters.genre===g}
          onClick={()=>change({genre:filters.genre===g?"":g,releaseDate:""})}>{g}</button>)}
      </div>
      {panel && <Filters filters={filters} order={order} apply={change} close={()=>setPanel(false)}/>}
      <div className="sc-tags">
        {Object.entries(filters).map(([k,v])=><button key={k} onClick={()=>change({[k]:""})}>
          {labels[k]} · {k==="releaseDate"?formatDate(v):v}<X size={14}/></button>)}
        {order!=="default" && <button onClick={()=>change({sort:""})}>{orders[order]}<X size={14}/></button>}
      </div>
      <header className="sc-heading">
        <div><h2>Bộ sưu tập</h2><span role="status">{pagination && pagination.total.toLocaleString("vi-VN")+" bài hát"}</span></div>
        <Sort order={order} change={sort=>change({sort})}/>
        <div className="sc-switch" role="group" aria-label="Chế độ hiển thị">
          <button aria-label="Lưới" aria-pressed={!list} onClick={()=>change({layout:""})}><Grid2X2 size={18}/></button>
          <button aria-label="Danh sách" aria-pressed={list} onClick={()=>change({layout:"list"})}><List size={19}/></button>
        </div>
      </header>
      {busy || songs.length ? <section key={key} className={list?"sc-list":"sc-grid"} aria-label="Bài hát" aria-busy={busy}>
        {busy ? Array.from({length:limit},(_,i)=><div key={i} className="sc-loading"/>) :
          songs.map((song,i)=><SongTile key={song._id} song={song} index={i} reduced={reduced}/>)}
      </section> : <div className="sc-notice">
        {result.status!=="ready" ? <><p role="alert">{result.message}</p><button onClick={result.retry}>Thử lại</button></> :
          <><p>{pagination?.total?"Trang này không có bài hát.":Object.keys(filters).length?"Không tìm thấy bài hát phù hợp.":"Thư viện chưa có bài hát."}</p>
            <Link to="/songs?view=all">Về đầu bộ sưu tập</Link></>}
      </div>}
      {pagination?.pages>1 && page<=pagination.pages && <Pagination page={page} pages={pagination.pages} go={go}/>}
    </div>
  </main>;
}
