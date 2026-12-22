import { reasonFor } from "../../contexts/playbackContract";
import { toast } from "sonner";
import { playbackApi } from "../../services/playbackApi";
import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { MotionConfig, motion } from "motion/react";
import { GripVertical, Infinity as InfinityIcon, ListStart, Pause, Play, X } from "lucide-react";
import { playlistApi } from "../../services/songApi";
import useSongRequest from "../../pages/songs/useSongRequest";
import { getMediaUrl } from "../../utils/mediaUrl";
import useQueueDrag from "./useQueueDrag";
import "./studio-queue.css";

export function SaveTrack({ track, playlistAdded }) {
  const [page, setPage] = useState(0);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const request = useCallback(signal => page ? playlistApi.mine({ page }, signal) : Promise.resolve(null), [page]);
  const result = useSongRequest(request);
  async function save(id) {
    setSaving(true);
    try {
      await playlistApi.toggleSong(id, track._id, true);
      playlistAdded(track._id);
      setMessage("Đã thêm vào playlist");
      setPage(0);
    } catch { setMessage("Không thể lưu bài. Hãy thử lại."); }
    finally { setSaving(false); }
  }
  return <div className="pq-save">
    <button aria-expanded={!!page} onClick={() => { setMessage(""); setPage(page ? 0 : 1); }}>
      {page ? "Đóng" : "+ Thêm vào playlist"}
    </button>
    {message && <small role="status">{message}</small>}
    {!!page && (result.pending ? <small>Đang tải…</small> : result.message ? <button onClick={result.retry}>Thử lại</button> :
      <>
        {!result.response?.data?.length && <small>Bạn chưa có playlist.</small>}
        {result.response?.data.map(item => <button key={item._id} disabled={saving} onClick={() => save(item._id)}>{item.name}</button>)}
        {page > 1 && <button onClick={() => setPage(page-1)}>Trang trước</button>}
        {page < result.response?.pagination?.pages && <button onClick={() => setPage(page+1)}>Trang sau</button>}
      </>)}
  </div>;
}

async function feedback(player, track, hide) {
  try {
    await player.setHidden(track._id, hide);
    toast.success(hide ? "Đã ẩn khỏi đề xuất" : "Đã cho phép đề xuất lại", hide ? {
      action: { label: "Hoàn tác", onClick: () => feedback(player, track, false) }
    } : {});
  } catch { toast.error("Không thể cập nhật tùy chọn."); }
}

function Preferences({ player }) {
  const [page, setPage] = useState(0);
  const request = useCallback(signal => page ? playbackApi.hidden(page, signal) : Promise.resolve(null), [page]);
  const result = useSongRequest(request);
  const names = new Map([...player.originalContextTracks, ...player.queue, ...player.playbackHistory.map(x => x.track)].map(t => [t._id, t.title]));
  return <div className="pq-save">
    <button onClick={() => setPage(page ? 0 : 1)}>{page ? "Đóng" : "Bài đã ẩn khỏi đề xuất"}</button>
    {page > 0 && (result.pending ? <small>Đang tải…</small> : result.message ? <button onClick={result.retry}>Thử lại</button> :
      <>
        {!result.response?.data.length && <small>Không có bài đã ẩn trên trang này.</small>}
        {result.response?.data.map(({song}) => <button key={song} onClick={async () => {
          await feedback(player, { _id: song }, false);
          result.retry();
        }}>Bỏ ẩn · {names.get(song) || song}</button>)}
        {page > 1 && <button onClick={() => setPage(page-1)}>Trang trước</button>}
        {page < result.response?.pagination.pages && <button onClick={() => setPage(page+1)}>Trang sau</button>}
      </>)}
    {["offline", "conflict"].includes(player.syncStatus) && <>
      <small role="status">Đồng bộ đang tạm dừng. Hàng đợi vẫn được giữ trên thiết bị này.</small>
      <button onClick={() => window.confirm("Dùng hàng đợi này thay cho phiên đã lưu trên máy chủ?") && player.manageSession(false)}>Đồng bộ từ thiết bị này</button>
    </>}
    <button onClick={() => window.confirm("Dừng phát và xóa phiên nghe đã lưu trên máy chủ và thiết bị này?") && player.manageSession(true)}>Xóa phiên nghe đã lưu</button>
  </div>;
}

function Cover({ track }) {
  const url = getMediaUrl(track.coverImage);
  return url ? <img src={url} alt="" loading="lazy"/> : <span>♫</span>;
}

function Row({ item, index, lane, player, drag }) {
  const { track } = item;

  const move = to => player.moveQueue(lane, index, to, item.queueItemId);
  return <motion.li data-index={index} data-item={item.queueItemId} layout="position" transition={{layout:{type:"spring",stiffness:420,damping:40}}}
    initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="pq-row">
    <button className="pq-grip" title="Kéo hoặc dùng phím lên, xuống" aria-label={"Di chuyển " + track.title}
      aria-keyshortcuts="ArrowUp ArrowDown" onPointerDown={event => drag(event,index)}
      onKeyDown={e => {
        if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
        e.preventDefault();
        const to = index + (e.key === "ArrowUp" ? -1 : 1);
        if (to >= 0 && to < player[lane].length) move(to);
      }}><GripVertical size={17}/></button>
    <button className="pq-main" onClick={() => player.playFromQueue(item.queueItemId)}>
      <Cover track={track}/>
      <span><b>{track.title || "Bài trong phiên đã lưu"}</b><small>{[track.artistDetails?.name ?? track.artist, reasonFor(track)].filter(Boolean).join(" · ")}</small></span>
    </button>
    {!track.deferred && <button aria-label={"Phát tiếp theo " + track.title} title="Phát tiếp theo"
      onClick={() => player.playNext(track, item.source)}><ListStart size={17}/></button>}
    {(lane === "autoplayQueue" || item.smartPick) && <button title="Không quan tâm" aria-label={"Không quan tâm " + track.title} onClick={() => feedback(player,track,true)}>⊘</button>}
    <button aria-label={"Xóa " + track.title} onClick={() => move(null)}><X size={16}/></button>
  </motion.li>;
}

function Group({ player, lane, title }) {
  const [scroll, setScroll] = useState(0);
  const list = player[lane];
  const drag = useQueueDrag(list,lane,player);
  if (!list.length) return null;
  const rows = list;
  const virtual = rows.length > 60;
  const offset = virtual ? Math.max(0, Math.min(rows.length - 15, Math.floor(scroll / 60) - 4)) : 0;
  const visible = virtual ? rows.slice(offset, offset + 15) : rows;
  return <>
    <h3>{title} · {rows.length}</h3>
    <div className={virtual ? "pq-scroll" : ""} onScroll={virtual ? e => setScroll(e.currentTarget.scrollTop) : undefined}>
      <ul style={{ paddingTop: offset * 60, paddingBottom: (rows.length-offset-visible.length)*60 }}>
        {visible.map((item,i) => <Row drag={drag} key={item.queueItemId} item={item} index={offset+i} lane={lane} player={player}/>)}
      </ul>
    </div>
  </>;
}

export default function StudioQueue({ player: p, dismiss }) {
  const t = p.song;
  const source = p.current?.source ?? p.playbackContext;
  const types = { ALBUM:"Album", PLAYLIST:"Playlist", SAVED_PLAYLIST:"Playlist đã lưu", SINGLE:"Bài hát", ARTIST:"Nghệ sĩ",
    FAVORITES:"Yêu thích", SEARCH:"Tìm kiếm", CHART:"Bảng xếp hạng", RECOMMENDATION:"Đề xuất", RECENTLY_PLAYED:"Nghe gần đây", MOOD:"Cảm xúc" };

  return <MotionConfig reducedMotion="user" transition={{ duration: .27, ease: "easeOut" }}>
    <div className="pq">
      <h3>Đang phát {p.queue.length > 1 && <button onClick={p.clearQueue}>Xóa hàng đợi</button>}</h3>
      <div className="pq-now">
        <motion.div key={t._id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}><Cover track={t}/></motion.div>
        <Link to={"/songs/" + t._id} onClick={dismiss}><b>{t.title}</b><small>{t.artistDetails?.name ?? t.artist}</small>
          <small>{p.error || (p.isBuffering ? "Đang tải…" : p.playing ? "Đang phát" : "Tạm dừng")}</small></Link>
        {p.playing && <span className="pq-eq"><i/><i/><i/></span>}
        <button aria-label={p.playing ? "Tạm dừng" : "Phát"} onClick={p.toggle}>{p.playing ? <Pause/> : <Play/>}</button>
      </div>
      {p.listening?.room ? <Link to="/rooms" className="pq-room" onClick={dismiss}>Quản lý hàng đợi trong phòng nghe chung →</Link> : <>
      <details className="pq-options"><summary>Tùy chọn bài hát</summary><SaveTrack playlistAdded={p.playlistAdded} key={t._id} track={t}/>
      <div className="pq-save"><button onClick={() => feedback(p,t,!p.hiddenIds?.includes(t._id))}>{p.hiddenIds?.includes(t._id) ? "Cho phép đề xuất lại" : "Không quan tâm"}</button></div>
      <div className="pq-save">
        <button onClick={() => p.startRadio(t)}>Radio · {t.title}</button>
        {["PLAYLIST","SAVED_PLAYLIST","FAVORITES"].includes(p.playbackContext?.type) &&
          <button aria-pressed={!!p.smart} onClick={() => p.smartShuffle(p.originalContextTracks,p.playbackContext)}>Smart Shuffle · {p.smart ? "Bật" : "Tắt"}</button>}
        {p.smartError && <small>Chưa tải được gợi ý Smart Shuffle.</small>}
      </div>
      </details>
      <Group player={p} lane="forward" title="Tiếp tục"/>
      <Group player={p} lane="playNextQueue" title="Ưu tiên phát tiếp"/>
      {source && <div className="pq-source">
        <small>Đang phát từ · {p.radio ? "Radio" : types[source.type] ?? "Thư viện"}</small>
        <b title={source.name}>{source.name || t.title}</b>
      </div>}
      <Group player={p} lane="contextQueue" title="Tiếp theo"/>
      <Group player={p} lane="playLastQueue" title="Cuối hàng đợi"/>
      <h3 className="pq-auto">{p.radio ? "Radio" : "AutoPlay"} <button aria-label="Tự động phát" aria-pressed={(!!p.radio || p.autoplayEnabled)} onClick={p.toggleAutoplay}>
        <InfinityIcon size={23}/>{(!!p.radio || p.autoplayEnabled) ? "Bật" : "Tắt"}</button></h3>
      {(!!p.radio || p.autoplayEnabled) && <>
        <Group player={p} lane="autoplayQueue" title="Đề xuất"/>
        {p.loading && <div className="pq-loader" role="status" aria-label="Đang tải đề xuất"/>}
        {p.autoError && <small>Chưa có bài phát được. Hãy thử bỏ ẩn bài hát hoặc thêm bài vào hàng đợi.</small>}
        {!p.autoError && p.exhausted && !p.autoplayQueue.length && <small>Đang chọn bài tiếp theo…</small>}
      </>}
      {!p.loading && !p.radio && !p.autoplayEnabled && p.queue.length < 2 && <p className="pq-end">Không còn bài tiếp theo.</p>}
      <details className="pq-options" open={["offline","conflict"].includes(p.syncStatus)}><summary>Phiên nghe và bài đã ẩn</summary><Preferences player={p}/></details>
      </>}
    </div>
  </MotionConfig>;
}
