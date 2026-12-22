import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { X, ListEnd, ListStart, Play, Heart, Music2, User, Disc3 } from "lucide-react";
import { MotionConfig } from "motion/react";
import { toast } from "sonner";
import HistoryFeed from "./HistoryFeed";
import StudioQueue, { SaveTrack } from "./StudioQueue";
import "./activity.css";

function Actions({ player, track, dismiss, close }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const artist = track.artistDetails?._id ?? track.artistId;
  const album = track.albumDetails?._id ?? track.albumId;
  const saved = player.isFavorite(track._id);
  const run = action => { close(); action(); };
  return <dialog ref={ref} className="activity-actions" data-lenis-prevent aria-label={"Tùy chọn "+track.title}
    onCancel={e => { e.preventDefault(); e.stopPropagation(); close(); }}
    onClick={e => { if (e.target === ref.current) close(); }}>
    <div>
      <header><b>{track.title}</b><button onClick={close} aria-label="Đóng tùy chọn"><X size={18}/></button></header>
      {track.audioFile && !player.listening?.room && <>
        <button onClick={() => run(() => player.song._id === track._id ? !player.playing && player.toggle() : player.playSong(track))}><Play/>Phát ngay</button>
        <button onClick={() => run(() => player.playNext(track) && toast.success("Sẽ phát tiếp theo"))}><ListStart/>Phát tiếp theo</button>
        <button onClick={() => run(() => player.addToQueue(track) && toast.success("Đã thêm vào cuối hàng đợi"))}><ListEnd/>Thêm vào cuối hàng đợi</button>
      </>}
      <SaveTrack track={track} playlistAdded={player.playlistAdded}/>
      <button onClick={() => run(() => player.updateFavorite(track._id,!saved).catch(() => toast.error("Không thể cập nhật yêu thích.")))}>
        <Heart fill={saved ? "currentColor" : "none"}/>{saved ? "Bỏ yêu thích" : "Thêm vào yêu thích"}</button>
      <Link to={"/songs/"+track._id} onClick={dismiss}><Music2/>Đi đến bài hát</Link>
      {artist && <Link to={"/artists/"+artist} onClick={dismiss}><User/>Đi đến nghệ sĩ</Link>}
      {album && <Link to={"/albums/"+album} onClick={dismiss}><Disc3/>Đi đến album</Link>}
    </div>
  </dialog>;
}

export default function ActivityPanel({ tab, player, art, onTab, closeRef, onClose, dismiss }) {
  const [visited,setVisited] = useState(false);
  const [menu,setMenu] = useState(null);
  const [drag,setDrag] = useState(null);
  const history = tab === "history";
  function select(value) {
    onTab(value);
    setVisited(true);
  }
  const hover = useRef(null);
  const stopHover = () => clearTimeout(hover.current);
  useEffect(() => () => clearTimeout(hover.current), []);
  useLayoutEffect(() => {
    const drawer = closeRef.current?.closest("aside");
    if (!drawer) return;
    const siblings = [...drawer.parentElement.children].filter(node => node !== drawer && !node.matches(".studio-drawer-shade") && !node.inert);
    for (const node of siblings) node.inert = true;
    return () => { for (const node of siblings) node.inert = false; };
  }, [closeRef]);
  const dragTrack = useCallback(track => {
    clearTimeout(hover.current);
    setDrag(track);
  }, []);
  function drop(e,next) {
    stopHover();
    e.preventDefault();
    if (!drag) return;
    const ok = next ? player.playNext(drag) : player.addToQueue(drag);
    if (ok) toast.success(next ? "Sẽ phát tiếp theo" : "Đã thêm vào cuối hàng đợi");
    setDrag(null);
    if (ok) select("queue");
  }
  return <MotionConfig reducedMotion="user">
    <div className="activity-art" aria-hidden="true">{art.layers.map((url,i) => url && <img key={url} alt="" src={url} data-front={i===art.layers.length-1}/>)}</div>
    <div className="activity-head">
      <header><div><small>LET'S HEAR / LISTENING STUDIO</small><h2>Phiên nghe của bạn</h2></div>
        <button ref={closeRef} type="button" className="studio-icon" onClick={onClose} aria-label="Đóng bảng"><X size={20}/></button></header>
      <div role="tablist" aria-label="Hoạt động nghe" className="activity-tabs" data-next={!history}
        onKeyDown={e => {
          if (!["ArrowLeft","ArrowRight"].includes(e.key)) return;
          e.preventDefault();
          select(history ? "queue" : "history");
          e.currentTarget.querySelector('[aria-selected="false"]').focus();
        }}>
        {["history","queue"].map((value,i) => <button key={value} id={"tab-"+value} role="tab" tabIndex={tab === value ? 0 : -1}
          aria-selected={tab===value} aria-controls={"panel-"+value} onClick={() => select(value)}
          onDragEnter={() => {
            if (!drag || value !== "queue" || !history) return;
            stopHover();
            hover.current = setTimeout(() => select("queue"), 420);
          }} onDragLeave={stopHover}
          onDragOver={e => { if (drag && value === "queue") { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } }}
          onDrop={e => { if (value === "queue") drop(e,true); }}>{i ? "Phát tiếp theo" : "Lịch sử nghe"}</button>)}
      </div>
    </div>
    <div className="activity-scroll" role="tabpanel" id="panel-history" aria-labelledby="tab-history" data-lenis-prevent inert={!history}>
      {(history || visited) && <HistoryFeed player={player} active={history} dismiss={dismiss} onMenu={setMenu} onDrag={player.listening?.room ? null : dragTrack}/>}
    </div>
    <div className="activity-scroll" role="tabpanel" id="panel-queue" aria-labelledby="tab-queue" data-lenis-prevent inert={history}>
      {(!history || visited) && <StudioQueue player={player} dismiss={dismiss}/>}
    </div>
    {drag && <div className="activity-drop"><strong>{drag.title}</strong>{[true,false].map(next => <button key={String(next)}
      onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect="copy"; e.currentTarget.dataset.over="true"; }}
      onDragLeave={e => delete e.currentTarget.dataset.over}
      onDrop={e => drop(e,next)}>{next ? "Phát tiếp theo" : "Thêm cuối hàng đợi"}</button>)}</div>}
    {menu && <Actions track={menu} player={player} dismiss={dismiss} close={() => setMenu(null)}/>}
  </MotionConfig>;
}
