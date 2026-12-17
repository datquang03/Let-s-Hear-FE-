import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowDown, ArrowUp, ArrowUpRight, Trash2 } from "lucide-react";

import FavoriteSongButton from "../../components/FavoriteSongButton";
import { Movement, Playback } from "./LibraryStage";
import { toast } from "sonner";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import songApi, { playlistApi } from "../../services/songApi";
import AlbumCover from "../../components/AlbumCover";
import useSongRequest from "./useSongRequest";
import PlaylistCoverInput from "./PlaylistCoverInput";

function duration(seconds) {
  return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2,"0");
}

function CollectionPlay({ tracks, label = false }) {
  const { song, queue } = useMusicPlayer();
  const playable = tracks.filter(track => track.audioFile);
  const same = playable.length === queue.length &&
    playable.every((track, index) => track._id === queue[index]._id);
  const current = same && playable.find(track => track._id === song?._id);
  return <Playback tracks={playable} song={current || playable[0]} label={label}/>;
}

function CollectionCover({ item, tracks }) {
  const [failed, setFailed] = useState(false);
  const covers = item.coverImage && !failed ? [item.coverImage] :
    tracks.map(song => song.coverImage).filter(Boolean).slice(0,4);
  return <span className="lh-cover" data-count={covers.length} data-preview={covers[0]}
    onErrorCapture={() => setFailed(true)}>
    {covers.length ? covers.map((src,i) => <AlbumCover key={i + src} coverImage={src}/>) : <AlbumCover/>}
  </span>;
}

export function CollectionCard({ item, index }) {
  const ref = useRef(null);
  const [visible, show] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { show(true); observer.disconnect(); }
    }, { rootMargin: "160px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  const load = useCallback(signal => visible ? playlistApi.detail(item._id, signal) :
    Promise.resolve(null), [visible, item._id]);
  const { response, message, retry } = useSongRequest(load);
  const tracks = response?.data.songs.map(entry => entry.song) ?? [];
  const total = tracks.length && tracks.every(song => song.durationSeconds > 0)
    ? duration(tracks.reduce((sum,song) => sum + song.durationSeconds,0)) : null;
  const url = "/playlists/" + item._id;
  return <article ref={ref} className="lh-card" style={{"--i":index}}>
    <Link to={url} aria-label={item.name}>
      <CollectionCover item={item} tracks={tracks}/>
    </Link>
    <footer><Link className="lh-title" to={url}>{item.name}
      <small>{item.owner?.username} · {item.isPublic ? "Công khai" : "Riêng tư"}</small>
      {response && <small>{tracks.length} bài {total && "· " + total}</small>}
    </Link>
    <CollectionPlay tracks={tracks}/>
    <Link className="su-more" to={url} aria-label={"Mở và quản lý " + item.name}><ArrowUpRight size={18}/></Link></footer>
    {message && <button title={message} onClick={retry}>Tải lại playlist</button>}
  </article>;
}

export function Tracks({ tracks, chart, edit, act, busy }) {
  const player = useMusicPlayer();
  function move(i, step) {
    const ids = tracks.map(track => track._id);
    [ids[i], ids[i + step]] = [ids[i + step], ids[i]];
    act(() => playlistApi.reorder(edit, ids));
  }
  return <ol className="su-tracks">{tracks.map((song, i) => {
    const row = chart?.[i];
    const current = player.song?._id === song._id;
    return <li key={song._id} className="lh-row" data-flip-id={song._id} data-preview={song.coverImage} data-current={current} data-playing={current && player.playing} style={{"--i":i}} draggable={!!edit && !busy}
      onDragStart={e => { if (edit) e.dataTransfer.setData("application/x-song-id", song._id); }}
      onDragOver={e => { if (edit && !busy) e.preventDefault(); }}
      onDrop={e => {
        if (!edit || busy) return;
        e.preventDefault();
        const ids = tracks.map(track => track._id);
        const from = ids.indexOf(e.dataTransfer.getData("application/x-song-id"));
        if (from < 0 || from === i) return;
        ids.splice(i, 0, ...ids.splice(from, 1));
        act(() => playlistApi.reorder(edit, ids));
      }}>
      <strong>{current ? <span className="su-eq" aria-label={player.playing ? "Đang phát" : "Tạm dừng"}><i/><i/><i/><i/></span> : row?.rank ?? i + 1}</strong>
      <Movement row={row}/>
      <AlbumCover coverImage={song.coverImage}/>
      <Link className="lh-title" to={"/songs/" + song._id}>{song.title}<small>{song.artist}</small></Link>
      {song.genre && <span className="su-genre">{song.genre}</span>}
      {row && <span className="su-plays">{row.plays.toLocaleString("vi-VN")} lượt nghe</span>}
      <span className="su-duration">{song.durationSeconds > 0 ? duration(song.durationSeconds) : song.duration !== "0:00" && song.duration}</span>
      {!edit && <FavoriteSongButton song={song}/>}
      <Playback tracks={tracks} song={song}/>
      {edit && <>
        <button disabled={busy || i === 0} aria-label="Đưa lên" onClick={() => move(i, -1)}><ArrowUp size={16} /></button>
        <button disabled={busy || i === tracks.length - 1} aria-label="Đưa xuống" onClick={() => move(i, 1)}><ArrowDown size={16} /></button>
        <button disabled={busy} aria-label="Gỡ bài" onClick={() => act(() => playlistApi.toggleSong(edit, song._id, false))}><Trash2 size={16} /></button>
      </>}
    </li>;
  })}</ol>;
}

export function Playlist({ item, viewer, act, busy }) {
  const navigate = useNavigate();
  const owner = viewer && viewer === item.owner?._id;
  const id = item._id;
  const songs = item.songs.map(entry => entry.song);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [progress, setProgress] = useState(0);
  const search = useCallback(signal => query ? songApi.searchSongs({ q: query, page, limit: 10 }, { signal }) :
    Promise.resolve({ data: [] }), [query, page]);
  const results = useSongRequest(search);
  return <>
    <div className="su-collection">
      <CollectionCover item={item} tracks={songs}/>
      <div>
        <p>{item.owner?.username} · {songs.length} bài · {item.isPublic ? "Công khai" : "Riêng tư"}</p>
        <p>{item.description}</p>
        <div className="su-actions"><CollectionPlay tracks={songs} label/></div>
      </div>
    </div>
    <div className="lh-tools">
      {item.isPublic && <button onClick={() => act(async () => {
        await navigator.clipboard.writeText(window.location.href);
        toast.success("Đã sao chép liên kết");
      }, false)}>Sao chép liên kết</button>}
      {item.isPublic && viewer && <details>
        <summary>Gửi cho thành viên</summary>
        <form onSubmit={e => {
          e.preventDefault();
          const form = e.currentTarget;
          const recipient = form.elements.recipient.value.trim().split("/").filter(Boolean).pop();
          if (!/^[a-f0-9]{24}$/i.test(recipient) || recipient.toLowerCase() === viewer)
            return toast.error("Hãy nhập mã hoặc liên kết hồ sơ của thành viên khác.");
          act(async () => {
            await playlistApi.share(id, recipient);
            form.reset();
            toast.success("Đã gửi thông báo chia sẻ playlist");
          }, false);
        }}>
          <input name="recipient" aria-label="Mã hoặc liên kết hồ sơ" placeholder="Mã hoặc liên kết hồ sơ" required />
          <button disabled={busy}>Gửi thông báo</button>
        </form>
      </details>}
      {!owner && viewer && <button disabled={busy} onClick={() => act(() => playlistApi.save(id, !item.isSaved))}>
        {item.isSaved ? "Bỏ lưu" : "Lưu playlist"}</button>}
      {owner && <details key={JSON.stringify([item.name, item.description, item.coverImage, item.isPublic])}>
        <summary>Chỉnh sửa</summary>
        <form onSubmit={e => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          if (item.isPublic && !form.has("public") &&
            !window.confirm("Chuyển sang riêng tư sẽ xóa các lượt lưu và thông báo liên quan. Tiếp tục?")) return;
          const name = form.get("name").trim();
          if (name.length < 3) return toast.error("Tên playlist cần ít nhất 3 ký tự.");
          act(async () => {
            const cover = await playlistApi.coverFields(form, setProgress);
            await playlistApi.update(id, { name, description: form.get("description"),
              ...cover, isPublic: form.has("public") });
          });
        }}>
          <input name="name" aria-label="Tên playlist" defaultValue={item.name} minLength={3} maxLength={100} required />
          <input name="description" aria-label="Mô tả" defaultValue={item.description} maxLength={500} />
          <PlaylistCoverInput current={item.coverImage} busy={busy} progress={progress} />
          <label><input type="checkbox" name="public" defaultChecked={item.isPublic} /> Công khai</label>
          <button disabled={busy}>Lưu</button>
          <button type="button" disabled={busy} onClick={() => {
            if (window.confirm("Xóa playlist này?")) act(async () => {
              await playlistApi.remove(id);
              navigate("/library?tab=mine");
            }, false);
          }}>Xóa playlist</button>
        </form>
      </details>}
    </div>
    {owner && <form onSubmit={e => {
      e.preventDefault();
      setQuery(new FormData(e.currentTarget).get("query").trim());
      setPage(1);
    }}>
      <input name="query" aria-label="Tìm bài để thêm" placeholder="Tìm bài để thêm…" maxLength={100} required />
      <button>Tìm</button>
    </form>}
    {owner && query && <section>
      {results.pending ? "Đang tìm…" : results.response?.data?.length ?
        results.response.data.map(track => <div className="lh-row" key={track._id}>
          <span className="lh-title">{track.title}<small>{track.artist}</small></span>
          <button disabled={busy || songs.some(s => s._id === track._id)}
            onClick={() => act(() => playlistApi.toggleSong(id, track._id, true))}>Thêm</button>
        </div>) : results.message || "Không tìm thấy bài hát"}
      {page > 1 && <button onClick={() => setPage(page - 1)}>Trước</button>}
      {page < results.response?.pagination?.pages && <button onClick={() => setPage(page + 1)}>Sau</button>}
      <button onClick={() => setQuery("")}>Đóng kết quả</button>
    </section>}
    {!songs.length && <p>Playlist chưa có bài hát.</p>}
    <Tracks tracks={songs} edit={owner && id} act={act} busy={busy} />
  </>;
}
