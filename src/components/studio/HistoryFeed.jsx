import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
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
    {Array.from({length:count}, (_,i) => <div key={i}><i/><span><i/><i/></span><i/><i/></div>)}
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
  return <li className="activity-row" data-playing={playing} draggable={!!t.audioFile}
    onDragStart={e => {
      if (e.target.closest("a,.favorite-song-control,.activity-more")) { e.preventDefault(); return; }
      e.dataTransfer.effectAllowed = "copy";
      e.dataTransfer.setData("application/x-letshear",entry._id);
      onDrag(t);
    }} onDragEnd={() => onDrag(null)}>
    <button className="activity-hit" disabled={!t.audioFile} aria-label={(playing ? "Tạm dừng " : "Phát ") + t.title}
      onClick={() => onPlay(t)}>
      <span>{cover && <img src={cover} draggable={false} loading="lazy" alt=""/>}<Icon size={19} fill="currentColor"/></span>
    </button>
    <div className="activity-copy">
      <Link draggable={false} to={"/songs/"+t._id} onClick={dismiss}>{t.title}</Link>
      <small>{artistId ? <Link draggable={false} to={"/artists/"+artistId} onClick={dismiss}>{artist}</Link> : artist}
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
  const latest = useRef(player);
  useEffect(() => { latest.current = player; }, [player]);
  const play = useCallback(track => {
    const p = latest.current;
    if (p.song._id === track._id) p.toggle();
    else p.playSong(track);
  }, []);
  const load = useCallback(async page => {
    if (request.current) return;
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
    return () => {
      cancelled = true;
      request.current?.abort();
      request.current = null;
    };
  }, [load, player.listenStats]);
  useEffect(() => {
    const node = sentinel.current;
    if (!active || pending || failed || !node || !cache.next()) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      void load(cache.next());
    }, { root:node.closest(".activity-scroll"), rootMargin:"0px 0px 160px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [active, pending, failed, entries, cache, load]);
  const groups = useMemo(() => groupHistory(entries ?? []), [entries]);
  return <AnimatePresence initial={false} mode="popLayout">
    {pending && !entries ? <motion.div key="loading" exit={{opacity:0}} transition={{duration:.09}}><Skeleton/></motion.div> :
      <motion.div key="feed" initial={{opacity:0}} animate={{opacity:1}} transition={{duration:.12}}>
        {groups.map(([label,rows]) => <section key={label} className="activity-day">
          <h3>{label}</h3>
          <ul>{rows.map(({entry, time}) => <HistoryRow key={entry._id} entry={entry} time={time}
            playing={player.playing && player.song._id === entry.song?._id} onPlay={play} onMenu={onMenu} onDrag={onDrag} dismiss={dismiss}/>)}</ul>
        </section>)}
        {failed ? <div role="alert" className="activity-empty">Không tải được lịch sử nghe.<button onClick={() => load(failed)}>Thử lại</button></div> :
          !groups.length && !pending ? <div className="activity-empty"><Headphones size={35}/><h3>Hành trình âm nhạc bắt đầu từ đây.</h3>
            <p>Những bài hát bạn đã nghe sẽ xuất hiện tại đây.</p><Link to="/songs" onClick={dismiss}>Khám phá âm nhạc</Link></div> : null}
        {pending && entries?.length > 0 && pending > 1 && <Skeleton count={2}/>}
        <div ref={sentinel}/>
      </motion.div>}
  </AnimatePresence>;
}
