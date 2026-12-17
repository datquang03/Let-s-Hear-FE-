import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Grid2X2, List, Plus, Search } from "lucide-react";
import gsap from "gsap";
import useAuth from "../../contexts/useAuth";
import { playlistApi } from "../../services/songApi";
import useSongRequest from "./useSongRequest";
import { CollectionCard } from "./LibraryTracks";
import PlaylistArtwork, { Vinyl } from "./PlaylistArtwork";
import { fallbackStyle } from "./playlistAppearance";
import CreatePlaylistStudio from "./CreatePlaylistStudio";
import { getMediaUrl } from "../../utils/mediaUrl";
import { Loading } from "./LibraryStage";

// Search and sorting are local because the list API only accepts pagination.
async function summaries(signal) {
  const items = new Map();
  let page = 1;
  while (!signal.aborted) {
    const result = await playlistApi.mine({ page, limit:50 },signal);
    result.data.forEach(item => items.set(item._id,item));
    if (page >= (result.pagination?.pages ?? 1) || !result.data.length) break;
    page++;
  }
  return [...items.values()];
}

function Stack({ items }) {
  return <div className="ps-stack su-tilt" aria-hidden="true">
    <Vinyl/>
    {[2,1,0].map(i => <PlaylistArtwork key={i} item={items[i]}
      styleId={items[i] ? fallbackStyle(items[i]._id) : i}/>)}
  </div>;
}

const pageSize = 20;
export default function PersonalPlaylists({ setArt }) {
  const { currentUser } = useAuth();
  const owner = currentUser.username;
  const { state } = useLocation();
  const navigate = useNavigate();
  const track = state?.addTrack?.viewer === (currentUser._id ?? currentUser.id) ? state?.addTrack : null;
  const [creating, setCreating] = useState(!!track);
  const [sort, setSort] = useState("recent");
  const [query, setQuery] = useState("");
  const [list, setList] = useState(false);
  const [page, setPage] = useState(1);
  const [added, setAdded] = useState([]);
  const { response, message, pending, retry } = useSongRequest(summaries);
  const section = useRef(null);
  const launch = useRef(null);
  const origin = useRef(null);
  const items = useMemo(() => {
    const seen = new Set(added.map(item => item._id));
    return [...added,...(response || []).filter(item => !seen.has(item._id))];
  },[added,response]);
  const hero = useMemo(() => [...items.filter(p => p.coverImage), ...items.filter(p => !p.coverImage)].slice(0,3),[items]);
  useEffect(() => {
    setArt(getMediaUrl(hero[0]?.coverImage) || "/exhibition/universe.jpg");
  },[hero,setArt]);
  const filtered = useMemo(() => {
    const text = query.trim().toLocaleLowerCase("vi");
    const result = items.filter(p => p.name.toLocaleLowerCase("vi").includes(text));
    if (sort === "name") result.sort((a,b) => a.name.localeCompare(b.name,"vi",{numeric:true}));
    if (sort === "oldest") result.reverse();
    return result;
  },[items,query,sort]);

  useLayoutEffect(() => {
    if (!origin.current) return;
    const card = section.current.querySelector(".lh-card");
    if (!card) return;
    const cover = card.querySelector(".lh-cover");
    const before = origin.current;
    origin.current = null;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (card.getBoundingClientRect().bottom > innerHeight - 125 || card.getBoundingClientRect().top < 140)
      card.scrollIntoView({block:"center",behavior:"instant"});
    const after = cover.getBoundingClientRect();
    card.querySelector("a").focus({preventScroll:true});
    if (reduced) return;
    const ctx = gsap.context(() => {
      gsap.from(cover,{x:before.x-after.x,y:before.y-after.y,scale:before.width/after.width,
        transformOrigin:"0 0",ease:"power3.out",duration:.53,clearProps:"transform,transformOrigin"});
      gsap.from(card,{scale:.94,delay:.4,duration:.38,ease:"back.out(2)",clearProps:"transform"});
    },card);
    return () => ctx.revert();
  },[added,pending]);

  function open(event) {
    launch.current = event.currentTarget;
    setCreating(true);
  }
  function cancel() {
    setCreating(false);
    if (track) navigate("/library?tab=mine",{replace:true});
    (launch.current || section.current.querySelector(".ps-primary"))?.focus({preventScroll:true});
  }
  function created(item,bounds) {
    if (track) return navigate("/playlists/" + item._id,{replace:true});
    origin.current = bounds;
    setQuery("");
    setSort("recent");
    setPage(1);
    setAdded(prev => [{...item,owner:currentUser},...prev]);
    setCreating(false);
  }

  return <div className="ps-studio" ref={section}>
    <section className="ps-hero">
      <div>
        <span className="su-kicker">YOUR MUSIC. YOUR WORLD.</span>
        <h1>Playlist <em>của bạn.</em></h1>
        <p>Gom những bài bạn yêu thích thành nhạc nền cho từng khoảnh khắc.</p>
        <div><button className="ps-primary" onClick={open}><Plus size={19}/>Tạo playlist mới</button>
          {response && <small>{items.length} playlist</small>}</div>
      </div>
      <Stack items={hero}/>
    </section>
    <div className="ps-toolbar">
      <h2>Bộ sưu tập của bạn {response && <small>{items.length}</small>}</h2>
      <div>
        <label><Search size={17}/><input type="search" placeholder="Tìm playlist" aria-label="Tìm playlist"
          value={query} onChange={e => {setQuery(e.target.value);setPage(1);}}/></label>
        <select aria-label="Sắp xếp playlist" value={sort} onChange={e => {setSort(e.target.value);setPage(1);}}>
          <option value="recent">Mới cập nhật</option><option value="oldest">Cập nhật cũ nhất</option>
          <option value="name">Tên A–Z</option>
        </select>
        <div>{[Grid2X2,List].map((Icon,i) => <button key={i} aria-label={i ? "Dạng danh sách" : "Dạng lưới"}
          aria-pressed={list === !!i} onClick={() => setList(!!i)}><Icon size={18}/></button>)}</div>
      </div>
    </div>
    {pending && !added.length ? <Loading tab="mine"/> : message && !items.length ?
      <p role="alert">{message} <button onClick={retry}>Thử lại</button></p> :
      !items.length ? <section className="ps-empty">
        <Vinyl/><h3>Mọi bộ sưu tập đều bắt đầu từ một giai điệu.</h3>
        <p>Chọn một cái tên, một ảnh bìa và thêm bài hát đầu tiên.</p>
        <button className="ps-primary" onClick={open}><Plus size={18}/>Tạo playlist đầu tiên</button>
      </section> : <>
        {message && <p role="alert">{message} <button onClick={retry}>Tải lại bộ sưu tập</button></p>}
        {!filtered.length && <p>Không tìm thấy playlist. <button onClick={() => setQuery("")}>Xóa tìm kiếm</button></p>}
        <div className="ps-collection" data-list={list}>
          {filtered.slice((page-1)*pageSize,page*pageSize).map((item,i) =>
            <CollectionCard key={item._id} index={i} item={item} personal fresh={added[0]?._id === item._id}/>)}
        </div>
        {filtered.length > pageSize && <div className="lh-tools">
          <button disabled={page === 1} onClick={() => setPage(page-1)}>Trước</button>
          {page} / {Math.ceil(filtered.length/pageSize)}
          <button disabled={page*pageSize >= filtered.length} onClick={() => setPage(page+1)}>Sau</button>
        </div>}
      </>}
    {creating && <CreatePlaylistStudio owner={owner} track={track} onCancel={cancel} onCreated={created}/>}
  </div>;
}
