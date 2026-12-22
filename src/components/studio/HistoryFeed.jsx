import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Ellipsis, Headphones, Pause, Play } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import FavoriteSongButton from "../FavoriteSongButton";
import songApi from "../../services/songApi";
import { getMediaUrl } from "../../utils/mediaUrl";
import { groupHistory } from "./historyData";

function Skeleton({ count = 7 }) {
  return <div role="status" aria-label="Đang tải lịch sử" className="activity-loading">
    {count > 2 && <i/>}
    {Array.from({length:count}, (_,i) => <div key={i}><i/><span><i/><i/></span><i/><i/><i/></div>)}
  </div>;
}

const HistoryRow = memo(function HistoryRow({ entry, time, playing, onPlay, onMenu, onDrag, dismiss }) {
  const t = entry.song;
  if (!t?._id) return <li className="activity-missing">Bài hát không còn khả dụng <time>{time}</time></li>;
  const artist = t.artistDetails?.name ?? t.artist;
  const artistId = t.artistDetails?._id ?? t.artistId;
  const album = t.albumDetails?.name ?? t.album;
  const cover = getMediaUrl(t.coverImage);
  const Icon = playing ? Pause : Play;
  return <li className="activity-row" data-playing={playing} draggable={!!t.audioFile && !!onDrag}
    onDragStart={e => {
      if (e.target.closest("a,.favorite-song-control,.activity-more")) { e.preventDefault(); return; }
      e.dataTransfer.effectAllowed = "copy";
      e.dataTransfer.setData("application/x-letshear",entry._id);
      onDrag?.(t);
    }} onDragEnd={() => onDrag?.(null)}>
    <button className="activity-hit" disabled={!t.audioFile || !onPlay} aria-label={(playing ? "Tạm dừng " : "Phát ") + t.title}
      onClick={() => onPlay(t)}>
      <span>{cover && <img src={cover} draggable={false} loading="lazy" alt=""/>}<Icon size={19} fill="currentColor"/></span>
    </button>
    <div className="activity-copy">
      <Link draggable={false} title={t.title} to={"/songs/"+t._id} onClick={dismiss}>{t.title}</Link>
      <small title={[artist,album].filter(Boolean).join(" · ")}>{artistId ? <Link draggable={false} to={"/artists/"+artistId} onClick={dismiss}>{artist}</Link> : artist}
        {album && <span> · {album}</span>}</small>
    </div>
    <time dateTime={entry.listenedAt}>{time}</time>
    <FavoriteSongButton song={t}/>
    <button className="activity-more" aria-label={"Tùy chọn "+t.title} aria-haspopup="dialog" onClick={() => onMenu(t)}><Ellipsis size={19}/></button>
  </li>;
});

export default function HistoryFeed({ player, dismiss, onMenu, onDrag, active }) {
  const cache = player.historyCache;
  const [entries, setEntries] = useState(cache.read);
  const [pending, setPending] = useState(1);
  const [failed, setFailed] = useState(0);
  const sentinel = useRef(null);
  const request = useRef(null);
  const refresh = useRef(false);
  const latest = useRef(null);
  useLayoutEffect(() => { latest.current = { player, dismiss }; });
  const navigate = useCallback(event => latest.current.dismiss(event), []);
  const play = useCallback(track => {
    const p = latest.current.player;
    if (p.song._id === track._id) p.toggle();
    else p.playSong(track);
  }, []);
  const load = useCallback(async page => {
    if (request.current) {
      if (page === 1) refresh.current = true;
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setPending(page);
    setFailed(0);
    try {
      const { data, pagination } = await songApi.listeningHistory(page, controller.signal);
      if (controller.signal.aborted) return;
      setEntries(cache.store(data, pagination));
    } catch {
      if (!controller.signal.aborted) setFailed(page);
    } finally {
      if (request.current === controller) {
        request.current = null;
        setPending(false);
      }
    }
  }, [cache]);
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => { if (!cancelled) void load(1); });
    return () => { cancelled = true; };
  }, [load, player.listenStats]);
  useEffect(() => {
    if (!pending && refresh.current) {
      refresh.current = false;
      queueMicrotask(() => { if (sentinel.current) void load(1); });
    }
  }, [pending, load]);
  useEffect(() => {
    return () => {
      request.current?.abort();
      request.current = null;
    };
  }, [cache]);
  useEffect(() => {
    const node = sentinel.current;
    if (!active || pending || failed || !node || !cache.next()) return;
    const observer = new IntersectionObserver(([entry]) => {
      const nextPage = cache.next();
      if (!entry.isIntersecting || !nextPage || !node.isConnected) return;
      observer.disconnect();
      void load(nextPage);
    }, { root:node.closest(".activity-scroll"), rootMargin:"0px 0px 160px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [active, pending, failed, entries, cache, load]);
  const groups = useMemo(() => groupHistory(entries ?? []), [entries]);
  return <AnimatePresence initial={false} mode="popLayout">
    {pending && !entries ? <motion.div key="loading" exit={{opacity:0}} transition={{duration:.2}}><Skeleton/></motion.div> :
      <motion.div key="feed" initial={{opacity:0}} animate={{opacity:1}} transition={{duration:.2}}>
        {groups.map(([label,rows]) => <section key={label} className="activity-day">
          <h3>{label}<span aria-hidden="true">{rows.length}</span></h3>
          <ul>{rows.map(({entry, time}) => <HistoryRow key={entry._id} entry={entry} time={time}
            playing={player.playing && player.song._id === entry.song?._id} onPlay={player.listening?.room ? null : play} onMenu={onMenu} onDrag={onDrag} dismiss={navigate}/>)}</ul>
        </section>)}
        {failed ? <div role="alert" className="activity-empty">Không tải được lịch sử nghe.<button onClick={() => load(failed)}>Thử lại</button></div> :
          !groups.length && !pending ? <div className="activity-empty"><Headphones size={35}/><h3>Hành trình âm nhạc bắt đầu từ đây.</h3>
            <p>Những bài hát bạn đã nghe sẽ xuất hiện tại đây.</p><Link to="/songs" onClick={dismiss}>Khám phá âm nhạc</Link></div> : null}
        {pending && entries?.length > 0 && pending > 1 && <Skeleton count={2}/>}
        <div ref={sentinel}/>
      </motion.div>}
  </AnimatePresence>;
}
