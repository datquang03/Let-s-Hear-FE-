import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowDownRight, ArrowLeft, ArrowRight, AudioLines, CalendarDays, Check, Disc3, Heart, ListMusic, LockKeyhole, Pause, Play, Share2, Sparkles } from "lucide-react";
import OnlineDot from "../../components/OnlineDot";
import AlbumCover from "../../components/AlbumCover";
import useAuth from "../../contexts/useAuth";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import { nowPlaying, playlistApi } from "../../services/songApi";
import userApi from "../../services/userApi";
import useSongRequest from "../songs/useSongRequest";
import { getMediaUrl } from "../../utils/mediaUrl";
import "./member-profile.css";

const PAGE_SIZE = 12;
const errors = {
  400: "Mã người dùng không hợp lệ.",
  401: "Bạn cần đăng nhập để xem hồ sơ này.",
  404: "Không tìm thấy hồ sơ này.",
};

function formatTime(seconds) {
  const value = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}

function NowPlaying({ userId }) {
  const [activity, setActivity] = useState(null);
  const [clock, setClock] = useState(() => Date.now());
  const [failed, setFailed] = useState(false);
  const player = useMusicPlayer();

  useEffect(() => {
    let timer = null;
    let controller = null;
    let stopped = false;
    async function refresh() {
      if (document.visibilityState !== "visible" || stopped) return;
      controller?.abort();
      controller = new AbortController();
      try {
        const result = await nowPlaying(userId, controller.signal);
        if (controller.signal.aborted) return;
        const current = result?.data;
        setActivity(current?.song && current.updatedAt ? current : null);
        setFailed(false);
      } catch (error) {
        if (controller.signal.aborted) return;
        setActivity(null);
        if ([401, 403].includes(error?.response?.status)) {
          stopped = true;
          setFailed(true);
          return;
        }
        setFailed(true);
      }
      if (!stopped && document.visibilityState === "visible") timer = window.setTimeout(refresh, 25000);
    }
    function visibilityChanged() {
      window.clearTimeout(timer);
      if (document.visibilityState === "hidden") {
        controller?.abort();
        setActivity(null);
        return;
      }
      stopped = false;
      refresh();
    }
    if (document.visibilityState === "visible") refresh();
    document.addEventListener("visibilitychange", visibilityChanged);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", visibilityChanged);
    };
  }, [userId]);

  useEffect(() => {
    if (!activity) return undefined;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [activity]);

  const updatedAt = Date.parse(activity?.updatedAt);
  const fresh = activity && Number.isFinite(updatedAt) && clock - updatedAt < 75000;
  const song = fresh ? activity.song : null;
  if (!song) return <section className="member-now member-now--empty" aria-labelledby="member-now-title">
    <div className="member-now__empty-icon"><AudioLines size={22}/></div>
    <div><p className="member-kicker">NOW PLAYING</p><h2 id="member-now-title">Đang nghe</h2>
      <p>{failed ? "Chưa thể tải trạng thái nghe nhạc." : "Chưa có bài hát nào đang được chia sẻ."}</p></div>
    <span className="member-now__privacy"><LockKeyhole size={14}/> Riêng tư theo lựa chọn</span>
  </section>;

  const age = Math.max(0, (clock - updatedAt) / 1000);
  const duration = Number(song.durationSeconds) || 0;
  const position = Math.min(duration || Infinity, (Number(activity.position) || 0) + age);
  const ownPlayerPlaying = player.song?._id === song._id && player.playing;
  const cover = getMediaUrl(song.coverImage);
  return <section className="member-now" aria-labelledby="member-now-title" style={{ "--member-now-art": cover ? `url("${cover}")` : "none" }}>
    <div className="member-now__ambient" aria-hidden="true">{cover && <img key={cover} src={cover} alt=""/>}</div>
    <div className="member-now__cover"><AlbumCover coverImage={song.coverImage}/></div>
    <div className="member-now__content">
      <p className="member-kicker"><span className="member-equalizer" data-playing="true"><i/><i/><i/><i/></span> NOW PLAYING · ĐANG NGHE</p>
      <h2 id="member-now-title"><Link to={`/songs/${encodeURIComponent(song._id)}`}>{song.title}</Link></h2>
      <p className="member-now__artist">{song.artistDetails?.name ?? song.artist ?? "Nghệ sĩ"}</p>
      {duration > 0 && <div className="member-now__progress">
        <div role="progressbar" aria-label="Tiến độ bài hát" aria-valuemin={0} aria-valuemax={duration} aria-valuenow={Math.min(position, duration)}><i style={{ width:`${Math.min(100, position / duration * 100)}%` }}/></div>
        <span>{formatTime(position)} <span>{formatTime(duration)}</span></span>
      </div>}
      <div className="member-now__actions">
        <button type="button" className="member-action-primary" disabled={!song.audioFile} onClick={() => ownPlayerPlaying ? player.toggle() : player.playSong(song)}>
          {ownPlayerPlaying ? <Pause size={17} fill="currentColor"/> : <Play size={17} fill="currentColor"/>}
          {ownPlayerPlaying ? "Tạm dừng" : "Nghe bài hát này"}
        </button>
        <Link to={`/songs/${encodeURIComponent(song._id)}`}><ArrowDownRight size={17}/> Chi tiết bài hát</Link>
      </div>
    </div>
  </section>;
}

function PublicPlaylistCard({ playlist }) {
  const request = useCallback(signal => playlistApi.detail(playlist._id, signal), [playlist._id]);
  const { response } = useSongRequest(request);
  const player = useMusicPlayer();
  const tracks = response?.data?.songs?.map(row => row.song).filter(Boolean) ?? [];
  const playable = tracks.filter(song => song.audioFile);
  const images = playlist.coverImage ? [playlist.coverImage] : tracks.map(song => song.coverImage).filter(Boolean).slice(0, 4);
  return <article className="member-playlist-card">
    <Link className="member-playlist-card__art" to={`/playlists/${encodeURIComponent(playlist._id)}`} aria-label={`Mở playlist ${playlist.name}`}>
      {images.length ? images.map((image, index) => <img key={`${image}-${index}`} src={getMediaUrl(image)} alt="" loading="lazy"/>) : <Disc3 size={42}/>}
      <span className="member-playlist-card__open"><ArrowDownRight size={19}/></span>
    </Link>
    <div className="member-playlist-card__body">
      <div><h3><Link to={`/playlists/${encodeURIComponent(playlist._id)}`}>{playlist.name}</Link></h3>
        <p>{response ? `${tracks.length} bài hát` : "Playlist công khai"}</p></div>
      <button type="button" aria-label={`Phát playlist ${playlist.name}`} disabled={!playable.length}
        onClick={() => player.playCollection(playable, playable[0]?._id)}><Play size={16} fill="currentColor"/></button>
    </div>
  </article>;
}

function PublicPlaylists({ response, status, message, retry, page, setPage, compact = false }) {
  const playlists = response?.data ?? [];
  const pagination = response?.pagination;
  return <section className="member-section" aria-labelledby="member-playlists-title">
    <header className="member-section__heading"><div><p className="member-kicker">PUBLIC COLLECTIONS</p><h2 id="member-playlists-title">Playlist công khai</h2></div>
      {pagination?.total > 0 && <span>{pagination.total.toLocaleString("vi-VN")} playlist</span>}</header>
    {status === "loading" ? <div className="member-playlist-grid" aria-label="Đang tải playlist">{[1,2,3].slice(0,compact ? 2 : 3).map(key => <div className="member-playlist-skeleton" key={key}/>)}</div> :
      status !== "ready" ? <div className="member-profile__notice"><p role="alert">{message}</p><button type="button" onClick={retry}>Thử lại</button></div> :
      playlists.length ? <>
        <div className="member-playlist-grid">{(compact ? playlists.slice(0, 3) : playlists).map(item => <PublicPlaylistCard key={item._id} playlist={item}/>)}</div>
        {!compact && pagination?.pages > 1 && <nav className="member-pagination" aria-label="Phân trang playlist">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}><ArrowLeft size={16}/> Trước</button>
          <span>{page} / {pagination.pages}</span>
          <button type="button" disabled={page >= pagination.pages} onClick={() => setPage(page + 1)}>Sau <ArrowRight size={16}/></button>
        </nav>}
      </> : <div className="member-profile__empty"><ListMusic size={28}/><p>Người nghe này chưa có playlist công khai.</p></div>}
  </section>;
}

function FavoritesUnavailable() {
  return <section className="member-section member-favorites-unavailable" aria-labelledby="member-favorites-title">
    <p className="member-kicker">FAVORITE SONGS</p><h2 id="member-favorites-title">Nhạc yêu thích</h2>
    <div className="member-profile__empty"><Heart size={30}/><p>Danh sách yêu thích công khai chưa khả dụng trên hồ sơ này.</p></div>
  </section>;
}

function ProfileExperience({ user, userId }) {
  const [params, setParams] = useSearchParams();
  const selectedTab = ["overview", "favorites", "playlists"].includes(params.get("tab")) ? params.get("tab") : "overview";
  const pageParam = Number(params.get("page"));
  const page = Number.isSafeInteger(pageParam) && pageParam > 0 ? pageParam : 1;
  const request = useCallback(signal => playlistApi.byUser(userId, { page: selectedTab === "playlists" ? page : 1, limit: selectedTab === "playlists" ? PAGE_SIZE : 6 }, signal), [userId, selectedTab, page]);
  const playlists = useSongRequest(request);
  const avatar = getMediaUrl(user.avatar);
  const [copied, setCopied] = useState(false);
  function selectTab(tab) {
    const next = new URLSearchParams(params);
    if (tab === "overview") next.delete("tab");
    else next.set("tab", tab);
    next.delete("page");
    setParams(next, { preventScrollReset: true });
  }
  async function shareProfile() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/profile/${encodeURIComponent(userId)}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch { setCopied(false); }
  }

  return <div className="member-profile__page" style={{ "--member-profile-art": avatar ? `url("${avatar}")` : "none" }}>
    <header className="member-profile-hero">
      <div className="member-profile-hero__ambient" aria-hidden="true">{avatar && <img src={avatar} alt=""/>}</div>
      <div className="member-profile-hero__identity">
        <div className="member-portrait">{user.username?.trim().charAt(0).toUpperCase() || "U"}{avatar && <img src={avatar} alt=""/>}</div>
        <div className="member-profile-hero__copy">
          <p className="member-kicker">LET’S HEAR · MUSIC IDENTITY</p>
          <h1>{user.username}<OnlineDot user={user}/></h1>
          <div className="member-profile-hero__meta"><span>{user.role === "admin" ? "Quản trị viên" : "Người nghe"}</span>
            {user.createdAt && <span><CalendarDays size={14}/> Tham gia {new Date(user.createdAt).toLocaleDateString("vi-VN")}</span>}
            <span><ListMusic size={14}/> {playlists.status === "ready" ? `${(playlists.response?.pagination?.total ?? 0).toLocaleString("vi-VN")} playlist công khai` : "Playlist công khai"}</span>
          </div>
        </div>
      </div>
      <button type="button" className="member-profile-hero__share" onClick={shareProfile}>
        {copied ? <Check size={17}/> : <Share2 size={17}/>} {copied ? "Đã sao chép" : "Chia sẻ hồ sơ"}
      </button>
    </header>

    <NowPlaying userId={userId}/>

    <nav className="member-profile-tabs" role="tablist" aria-label="Nội dung hồ sơ">
      {[["overview", "Tổng quan", Sparkles], ["favorites", "Nhạc yêu thích", Heart], ["playlists", "Playlist công khai", ListMusic]].map(([tab, label, Icon]) =>
        <button type="button" key={tab} role="tab" aria-selected={selectedTab === tab} onClick={() => selectTab(tab)}><Icon size={17}/>{label}</button>)}
    </nav>

    {selectedTab === "overview" ? <div className="member-profile__columns">
      <FavoritesUnavailable/>
      <PublicPlaylists response={playlists.response} status={playlists.status} message={playlists.message} retry={playlists.retry} page={page} setPage={() => {}} compact/>
    </div> : selectedTab === "favorites" ? <FavoritesUnavailable/> :
      <PublicPlaylists response={playlists.response} status={playlists.status} message={playlists.message} retry={playlists.retry} page={page}
        setPage={value => { const next = new URLSearchParams(params); if (value > 1) next.set("page", value); else next.delete("page"); setParams(next, { preventScrollReset:true }); }} />}
  </div>;
}

function Member({ userId }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    userApi.get(userId, controller.signal).then(({ data }) => {
      if (!controller.signal.aborted) setResult({ user:data });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ status:error.response?.status });
    });
    return () => controller.abort();
  }, [userId, attempt]);

  if (!result) return <div className="member-profile__loading" role="status"><div/><span>Đang tải Music Identity…</span></div>;
  const { user, status } = result;
  if (!user) return <section className="member-profile__error">
    <Disc3 size={34}/><h1>Không thể mở hồ sơ</h1><p role="alert">{errors[status] ?? "Không thể tải hồ sơ lúc này."}</p>
    {status === 401 && <Link to="/login" state={{ from:`/profile/${userId}` }}>Đăng nhập</Link>}
    {!errors[status] && <button type="button" onClick={() => { setResult(null); setAttempt(value => value + 1); }}>Thử lại</button>}
  </section>;
  return <ProfileExperience user={user} userId={userId}/>;
}

export default function MemberProfilePage() {
  const { userId } = useParams();
  const { currentUser, isLoading } = useAuth();
  const viewer = currentUser?._id ?? currentUser?.id;
  if (viewer === userId) return <Navigate replace to="/profile"/>;
  return <main className="member-profile">
    {isLoading ? <div className="member-profile__loading" role="status"><div/><span>Đang tải tài khoản…</span></div> : <Member key={userId} userId={userId}/>}
  </main>;
}
