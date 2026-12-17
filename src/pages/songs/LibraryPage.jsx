import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Navigate, Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import useAuth from "../../contexts/useAuth";
import songApi, { playlistApi } from "../../services/songApi";
import { getErrorMessage } from "../../utils/errorHandler";
import useSongRequest from "./useSongRequest";
import PlaylistCoverInput from "./PlaylistCoverInput";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import { getMediaUrl } from "../../utils/mediaUrl";
import { Universe, Spotlight, Loading } from "./LibraryStage";
import { Playlist, Tracks, CollectionCard } from "./LibraryTracks";
import { ChartNoAxesCombined, Compass, ChevronDown, Check, Sparkles, ListMusic, Bookmark, LockKeyhole, Plus } from "lucide-react";
import "./library.css";

gsap.registerPlugin(Flip);
const icons = { trending: ChartNoAxesCombined, explore: Compass, picks: Sparkles, mine: ListMusic,
  saved: Bookmark, member: ListMusic };
const info = {
  trending: ["universe.jpg", "Những bài hát được nghe nhiều nhất theo từng thời điểm.", "Chưa có lượt nghe trong kỳ này. Hãy thử khoảng thời gian khác."],
  explore: ["life-morning.webp", "Chọn tâm trạng và thẻ để tìm nhạc hợp gu.", "Chưa có bài phù hợp. Hãy thử bỏ bớt bộ lọc."],
  picks: ["life-midnight.webp", "Gợi ý dựa trên những bài bạn đã nghe và yêu thích.", "Hãy nghe thêm nhạc để nhận gợi ý mới."],
  mine: ["genres.jpg", "Tạo playlist, thêm bài và sắp xếp theo cách của bạn.", "Đặt tên cho playlist đầu tiên của bạn ở trên."],
  saved: ["life-golden.webp", "Những playlist bạn đã lưu từ cộng đồng.", "Khi bạn lưu một playlist công khai, nó sẽ xuất hiện ở đây."],
  member: ["genres.jpg", "Khám phá tuyển tập của thành viên.", "Thành viên chưa công khai playlist nào."],
};
const moods = { chill: "Chill", sad: "Buồn", happy: "Vui vẻ", romantic: "Lãng mạn",
  energetic: "Sôi động", relaxing: "Thư giãn", nostalgic: "Hoài niệm", focus: "Tập trung" };

const tabs = { trending: "Bảng xếp hạng", explore: "Khám phá theo tâm trạng", picks: "Dành cho bạn",
  mine: "Playlist cá nhân", saved: "Playlist đã lưu", member: "Playlist công khai" };
const moodArt = { chill:"studio-chill.webp", sad:"life-midnight.webp", happy:"life-morning.webp",
  romantic:"search-romance.jpg", energetic:"studio-rock.webp", relaxing:"beyond-feel.webp",
  nostalgic:"life-golden.webp", focus:"life-zone.webp" };
const periods = { "24h":"24 giờ", "7d":"7 ngày", "30d":"30 ngày" };

function Banner({ tab, name }) {
  return <header className="lh-banner">
    <span className="su-kicker">{
      tab === "picks" ? "YOUR SOUND" : tab === "explore" ? "MOOD UNIVERSE" : "SOUND UNIVERSE"}</span>
    <h1>{name || tabs[tab]}</h1>
    {!name && <p>{info[tab][1]}</p>}
  </header>;
}

function Explore({ filter, setFilter }) {
  const { response, message, retry } = useSongRequest(songApi.labels);
  const selected = filter.mood?.split(",") ?? [];
  return <>
    {!response && !message && <Loading tab="explore"/>}
    <div className="lh-moods">{response?.data.moods.map((mood,i) => {
      const active = selected.includes(mood);
      return <button key={mood} className="su-tilt" style={{"--i":i}} aria-pressed={active} onClick={() => {
        const next = active ? selected.filter(m => m !== mood) : [...selected, mood];
        setFilter({ ...filter, mood: next.join(",") || undefined });
      }}><img alt="" src={"/exhibition/" + (moodArt[mood] ?? "universe.jpg")} />{moods[mood] || mood}{active && " ✓"}</button>;
    })}</div>
    <div className="lh-tools">
      <select aria-label="Thẻ" value={filter.tag || ""} onChange={e => setFilter({ ...filter, tag: e.target.value || undefined })}>
        <option value="">Tất cả thẻ</option>
        {response?.data.tags.map(tag => <option key={tag}>{tag}</option>)}
      </select>
      <button onClick={() => setFilter({})}>Xóa bộ lọc</button>
      {message && <button onClick={retry}>Tải lại thẻ</button>}
    </div>
  </>;
}

function Content({ tab, pid, member, viewer, setArt }) {
  const { state } = useLocation();
  const track = tab === "mine" && viewer && state?.addTrack?.viewer === viewer ? state.addTrack : null;
  const { song } = useMusicPlayer();
  const positions = useRef(null);
  const genres = useRef(new Set());
  const [options, setOptions] = useState([]);
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState({});
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [revision, refresh] = useState(0);
  const request = useCallback(signal => {
    const params = { page, limit: 20, ...filter };
    if (pid) return playlistApi.detail(pid, signal);
    switch (tab) {
      case "member": return playlistApi.byUser(member, params, signal);
      case "mine": return playlistApi.mine(params, signal);
      case "saved": return playlistApi.saved(params, signal);
      case "picks": return songApi.recommendations(20, signal);
      case "explore": return songApi.getAllSongs(params, { signal });
      default: return songApi.trending(params, signal);
    }
  }, [tab, pid, member, page, filter]);
  const { status, message, response, retry, pending, refreshing } = useSongRequest(request, revision);
  const { data, pagination } = response || {};
  const chart = !pid && tab === "trending";
  const picks = !pid && tab === "picks";
  const tracks = chart ? data?.map(row => row.song) : picks || (!pid && tab === "explore") ? data :
    pid ? data?.songs.map(entry => entry.song) : null;
  const active = tracks?.find(track => track._id === song?._id);
  const mood = filter.mood?.split(",").at(-1);
  const cover = (pid && data?.coverImage) || active?.coverImage || tracks?.[0]?.coverImage || data?.[0]?.coverImage;
  const background = moodArt[mood] ? "/exhibition/" + moodArt[mood] :
    getMediaUrl(cover) || "/exhibition/" + info[tab][0];
  useEffect(() => {
    if (pending && !mood) return;
    setArt(background);
  }, [background, setArt, pending, mood]);
  useEffect(() => {
    if (!chart || !data) return;
    data.forEach(row => { if (row.song.genre) genres.current.add(row.song.genre); });
    setOptions([...genres.current]);
  }, [chart, data]);
  function changeFilter(next) {
    const rows = document.querySelectorAll(".su-tracks [data-flip-id]");
    if (rows.length) positions.current = Flip.getState(rows);
    setFilter(next);
  }
  const period = filter.period || "7d";
  async function act(task, reload = true) {
    if (busy || refreshing) return;
    setBusy(true);
    try {
      await task();
      if (reload) {
        refresh(n => n + 1);
      }
    } catch (err) {
      if (pid && err.response?.status === 409) refresh(n => n + 1);
      toast.error(getErrorMessage(err));
    }
    finally { setBusy(false); }
  }
  const Icon = icons[tab];
  const ready = status === "ready" && !pending;
  useLayoutEffect(() => {
    if (!ready || !positions.current) return;
    const state = positions.current;
    positions.current = null;
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    const animation = Flip.from(state, { targets:document.querySelectorAll(".su-tracks [data-flip-id]"), duration:.4, ease:"power2.out" });
    return () => { animation.kill(); };
  }, [ready]);
  return <>
    {(!(chart || picks) || (ready && !tracks?.length) || message) &&
      <Banner tab={pid ? "mine" : tab} name={pid ? data?.name || "Playlist" : null}/>}
    {chart && <div className="lh-tools su-toolbar">
      <div className="su-period" style={{"--period":Object.keys(periods).indexOf(period)}}>
        {Object.entries(periods).map(([value,label]) => <button key={value} aria-pressed={period === value}
          onClick={() => period !== value && changeFilter({...filter,period:value})}>{label}</button>)}
      </div>
      <form onSubmit={e => {
        e.preventDefault();
        changeFilter({...filter,genre:new FormData(e.currentTarget).get("genre").trim()});
      }}>
        <input name="genre" list="su-genres" placeholder="Tất cả thể loại" aria-label="Thể loại" maxLength={50}/>
        <datalist id="su-genres">{options.map(genre => <option key={genre} value={genre}/>)}</datalist>
        <button>Lọc</button>
      </form>
    </div>}
    {!pid && tab === "explore" && <Explore filter={filter} setFilter={v => { setPage(1); setFilter(v); }} />}
    {!pid && tab === "mine" && <form onSubmit={e => {
      e.preventDefault();
      const form = new FormData(e.currentTarget);
      const name = form.get("name").trim();
      if (name.length < 3) return toast.error("Tên playlist cần ít nhất 3 ký tự.");
      act(async () => {
        const cover = await playlistApi.coverFields(form, setProgress);
        const result = await playlistApi.create({ name, ...cover });
        const id = result.data._id;
        if (track) {
          try {
            await playlistApi.toggleSong(id, track.songId, true);
            toast.success("Đã tạo playlist và thêm bài hát");
          } catch (error) {
            toast.error("Đã tạo playlist nhưng chưa thêm được bài hát. " + getErrorMessage(error));
          }
        }
        navigate("/playlists/" + id, { replace: !!track });
      }, false);
    }}>
      <input name="name" autoFocus={!!track} placeholder="Tên playlist mới" aria-label="Tên playlist" minLength={3} maxLength={100} required />
      <PlaylistCoverInput busy={busy} progress={progress} />
      <button disabled={busy}><Plus size={17}/> {track ? "Tạo và thêm bài hát" : "Tạo playlist riêng tư"}</button>
      {track && <p style={{width:"100%"}}>Playlist riêng tư sẽ có bài “{track.title}”. <Link to={"/songs/" + track.songId} replace>Quay lại bài hát ↗</Link></p>}
    </form>}
    {status === "loading" || pending ? <Loading tab={pid || tab === "explore" ? "list" : tab}/> :
      !ready && <p role="alert">{message} <button onClick={retry}>Thử lại</button></p>}
    {ready && pid && <Playlist item={data} viewer={viewer} act={act} busy={busy || refreshing} />}
    {ready && !pid && <>
      {!data.length && <div className="lh-empty"><Icon size={36}/><p>{info[tab][2]}</p>{["picks","saved","trending"].includes(tab) && <Link to="/library?tab=explore">Khám phá nhạc ↗</Link>}</div>}
      {(chart || picks) && <Spotlight tracks={tracks} chart={chart ? data : null} period={periods[period]}/>}
      {!!tracks?.length && <>
        <h2>{tabs[tab]} <small>{chart && periods[period] + " · "}{pagination?.total ?? tracks.length} bài</small></h2>
        <Tracks tracks={tracks} chart={chart ? data : null}/>
      </>}
      {["mine", "saved", "member"].includes(tab) && <div className="lh-grid">{data.map((item,index) =>
        <CollectionCard key={item._id} item={item} index={index}/>)}</div>}
      {(page > 1 || pagination?.pages > 1) && <div className="lh-tools">
        <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Trước</button>{page}
        <button disabled={page >= pagination.pages} onClick={() => setPage(page + 1)}>Sau</button>
      </div>}
    </>}
  </>;
}

export default function LibraryPage() {
  const { currentUser, isLoading } = useAuth();
  const viewer = currentUser?._id ?? currentUser?.id;
  const { pid } = useParams();
  const [params] = useSearchParams();
  const member = params.get("member");
  const links = ["trending", "explore", "picks", "mine", "saved"];
  const key = params.get("tab");
  const tab = member ? "member" : links.includes(key) ? key : "trending";
  const locked = !pid && !viewer && ["picks", "mine", "saved"].includes(tab);
  const [art, setArt] = useState("/exhibition/universe.jpg");
  const selected = pid || member ? "mine" : tab;
  const navigation = useRef(null);
  const trigger = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const SelectedIcon = icons[selected];
  useEffect(() => {
    if (!expanded) return;
    function dismiss(event) {
      if (!navigation.current?.contains(event.target)) setExpanded(false);
    }
    function escape(event) {
      if (event.key !== "Escape") return;
      setExpanded(false);
      trigger.current?.focus();
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [expanded]);
  if (!pid && key === "reports") return <Navigate replace to="/dashboard/reports"/>;
  if (!pid && key === "inbox" && !isLoading && !viewer)
    return <Navigate replace to="/login" state={{ from: "/library?tab=inbox" }}/>;
  return <Universe source={locked ? "/exhibition/" + info[tab][0] : art}>

    <nav ref={navigation} aria-label="Thư viện" style={{"--tab":links.indexOf(selected)}}>
      <button ref={trigger} className="su-menu-trigger" aria-expanded={expanded} aria-controls="su-sections"
        onClick={() => setExpanded(!expanded)}>
        <SelectedIcon size={19}/>{tabs[selected]}<ChevronDown size={18}/>
      </button>
      <div id="su-sections">{links.map(name => {
      const Icon = icons[name];
      return <Link key={name} aria-current={name === selected ? "page" : undefined} to={"/library?tab=" + name}
        onClick={event => {
          if (!expanded || event.ctrlKey || event.metaKey || event.shiftKey) return;
          setExpanded(false);
          trigger.current?.focus({preventScroll:true});
          window.scrollTo({top:0, behavior:"instant"});
        }}>
        <Icon size={19}/>{tabs[name]}{selected === name && <Check className="su-selected" size={17}/>}
      </Link>;
    })}</div>
    </nav>
    <div className="lh-content" key={[tab,pid,member].join("-")}>
      {locked ? <><Banner tab={tab}/><div className="lh-empty"><LockKeyhole size={32}/>
        {isLoading ? "Đang tải tài khoản…" : <><p>Đăng nhập để sử dụng mục này.</p>
          <Link to="/login" state={{ from: "/library?tab=" + tab }}>Đăng nhập</Link></>}
      </div></> : <Content key={[viewer, tab, pid, member].join("-")} tab={tab} pid={pid} member={member} viewer={viewer}
        setArt={setArt} />}
    </div>
  </Universe>;
}
