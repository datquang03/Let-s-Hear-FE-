import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, AudioLines, Disc3, Music2, Music4 } from "lucide-react";
import { toast } from "sonner";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import useAuth from "../../contexts/useAuth";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import songApi from "../../services/songApi";
import useSongRequest from "../songs/useSongRequest";
import FavoriteCollection from "./FavoriteCollection";
import LikedSongsHero, { HeartArt } from "./LikedSongsHero";
import "./favorites-page.css";

function durationSeconds(song) {
  if (song.durationSeconds > 0) return song.durationSeconds;
  if (!/^\d{1,3}(:[0-5]\d){1,2}$/.test(song.duration)) return null;
  return song.duration.split(":").reduce((sum, part) => sum * 60 + Number(part), 0);
}

async function loadCollection(signal) {
  const tracks = new Map();
  let page = 1;
  while (!signal.aborted) {
    const { data, pagination } = await songApi.getMyFavorites({ page, limit: 100 }, { signal });
    for (const track of data) tracks.set(track._id, track);
    if (!data.length || page >= pagination.pages) break;
    page++;
  }
  return tracks;
}

function Discovery({ empty = false }) {
  return <section className={empty ? "liked-empty" : "liked-discover"}>
    {empty ? <div className="liked-notes" aria-hidden="true">
      <HeartArt outline /><Music2 /><Music4 />
    </div> : <Disc3 className="liked-record" size={64} aria-hidden="true" />}
    <div>
      <h2>{empty ? "Bộ sưu tập bắt đầu từ một giai điệu." : "Tìm thêm những giai điệu bạn yêu."}</h2>
      <p>{empty ? "Hãy lưu những bài hát bạn yêu thích để tìm lại chúng bất cứ lúc nào." :
        "Khám phá âm nhạc và làm đầy bộ sưu tập của riêng mình."}</p>
    </div>
    <Link className="liked-button" to="/songs">{empty ? "Khám phá bài hát" : "Khám phá âm nhạc"} <ArrowUpRight size={17} /></Link>
  </section>;
}

const Library = memo(function Library({ songs, activeId, playing, play, favorite, listens }) {
  const root = useRef(null);
  const [shown, setShown] = useState(songs);
  const snapshot = useRef(null);
  useLayoutEffect(() => {
    const node = root.current;
    const rows = Array.from(node.querySelectorAll(".liked-track"));
    if (shown === songs) {
      if (!snapshot.current) return;
      const flip = Flip.from(snapshot.current, { duration: .36, ease: "power2.out", prune: true });
      snapshot.current = null;
      return () => { flip.progress(1).kill(); };
    }
    const ids = new Set(songs.map(song => song._id));
    const removed = rows.filter(row => !ids.has(row.dataset.track));
    if (!removed.length || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const frame = requestAnimationFrame(() => setShown(songs));
      return () => cancelAnimationFrame(frame);
    }
    const animation = gsap.context(() => {
      const grid = removed[0].parentElement.dataset.grid === "true";
      const timeline = gsap.timeline({ onComplete: () => {
        if (grid) snapshot.current = Flip.getState(rows.filter(row => ids.has(row.dataset.track)));
        setShown(songs);
      } });
      timeline.set(removed, { pointerEvents: "none" })
        .to(removed, { opacity: 0, scale: .95, duration: .2, delay: .06 });
      if (!grid) timeline.to(removed, {
        height: 0, minHeight: 0, overflow: "hidden", duration: .24, ease: "power2.inOut",
      }, "-=.08");
    }, node);
    return () => animation.revert();
  }, [shown, songs]);
  return <>
    <LikedSongsHero songs={songs} activeId={activeId} playing={playing} play={play} />
    <div ref={root}>{shown.length ? <>
      <FavoriteCollection songs={shown} activeId={activeId} playing={playing} play={play} favorite={favorite} listens={listens} />
      {shown.length <= 5 && <Discovery />}
    </> : <Discovery empty />}
    </div>
  </>;
});

function Favorites() {
  const player = useMusicPlayer();
  const { favoriteChanges, song, playing, listenStats } = player;
  const latest = useRef(player);
  useLayoutEffect(() => { latest.current = player; }, [player]);

  // Keep a snapshot for undo. Only a new favorite outside this snapshot needs a refresh.
  const { status, response, message, retry } = useSongRequest(loadCollection);
  const [additions, setAdditions] = useState(new Map());
  const [priorLikes] = useState(() => new Set([...favoriteChanges].filter(([, saved]) => saved).map(([id]) => id)));
  useEffect(() => {
    if (!response) return;
    const controller = new AbortController();
    for (const [id, liked] of favoriteChanges) {
      if (!liked || response.has(id) || additions.has(id) || priorLikes.has(id)) continue;
      songApi.getSongById(id, { signal: controller.signal }).then(({ data }) => {
        if (!controller.signal.aborted && data?._id === id) {
          setAdditions(previous => new Map(previous).set(id, data));
        }
      }).catch(() => {
        if (!controller.signal.aborted) toast.error("Chưa thể tải bài hát vừa lưu.");
      });
    }
    return () => controller.abort();
  }, [response, favoriteChanges, additions, priorLikes]);
  const songs = useMemo(() => {
    if (!response) return [];
    const saved = new Map([...response, ...additions]);
    for (const [id, liked] of favoriteChanges) {
      if (!liked) saved.delete(id);
    }
    return Array.from(saved.values(), song => ({ ...song, seconds: durationSeconds(song) }));
  }, [response, favoriteChanges, additions]);

  const play = useCallback((tracks, id) => {
    const current = latest.current;
    if (id && current.song?._id === id && current.playing) current.toggle();
    else current.playCollection(tracks, id, { type: "FAVORITES", name: "Bài hát yêu thích" });
  }, []);

  const favorite = useCallback(async track => {
    try {
      await latest.current.updateFavorite(track._id, false);
      toast("Đã bỏ thích “" + track.title + "”", {
        action: { label: "Hoàn tác", onClick: async () => {
          try { await latest.current.updateFavorite(track._id, true); }
          catch { toast.error("Không thể lưu lại bài hát."); }
        } },
      });
    } catch (error) {
      if (error.code !== "ERR_CANCELED") toast.error("Không thể bỏ thích bài hát. Hãy thử lại.");
    }
  }, []);

  if (status === "loading") return <div className="liked-loading" role="status">
    <p><AudioLines /> Đang tải nhạc đã thích…</p><i /><i /><i />
  </div>;
  if (status !== "ready") return <section className="liked-error">
    <h1>Không thể tải nhạc đã thích</h1><p role="alert">{message}</p>
    <button className="liked-button" onClick={retry}>Thử lại</button>
  </section>;

  const activeId = (response.has(song?._id) || additions.has(song?._id)) && favoriteChanges.get(song._id) !== false ? song._id : null;
  return <>{songs.length > 0 && <button className="liked-button" aria-pressed={!!player.smart && player.playbackContext?.type === "FAVORITES"}
    onClick={() => player.smartShuffle(songs, { type: "FAVORITES", name: "Bài hát yêu thích" })}>Smart Shuffle{player.smart && player.playbackContext?.type === "FAVORITES" ? " · Bật" : ""}</button>}
    <Library songs={songs} activeId={activeId} playing={!!activeId && playing}
    play={play} favorite={favorite} listens={listenStats} /></>;
}

export default function FavoritesPage() {
  const { currentUser } = useAuth();
  return <main className="liked-page" aria-label="Nhạc đã thích">
    <div className="liked-wrap"><Favorites key={currentUser._id} /></div>
  </main>;
}
