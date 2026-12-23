import { stampLyricLine } from "../../utils/lyrics";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AudioLines, Disc3, FileAudio, Image, Music2, Pencil, Plus, Save, Search, Trash2, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import api from "../../services/api";
import AlbumCover from "../../components/AlbumCover";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import useAuth from "../../contexts/useAuth";
import albumApi from "../../services/albumApi";
import artistApi from "../../services/artistApi";
import songApi from "../../services/songApi";
import uploadSongBlob from "../../services/uploadSongBlob";
import { getErrorMessage } from "../../utils/errorHandler";
import { getMediaUrl } from "../../utils/mediaUrl";
import useSongRequest from "../songs/useSongRequest";
import AdminUploadField from "./AdminUploadField";
import "./song-admin.css";
import "./music-management.css";

const PAGE_SIZE = 12;
const FIELDS = [["title", "Tên bài hát", 200], ["genre", "Thể loại", 50]];
const AUDIO_LIMIT = 100 * 1024 ** 2;
const AUDIO_ACCEPT = ".mp3,.aac,.m4a,.mp4";
const AUDIO_FILE_PATTERN = /\.(mp3|aac|m4a|mp4)$/i;
const COVER_LIMIT = 5 * 1024 ** 2;
const formatNumber = new Intl.NumberFormat("vi-VN");
const shortDate = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeZone: "UTC" });
const requestStats = async (signal) => (await api.get("/admin/dashboard", { params: { days: 30, limit: 1 }, signal })).data;

function AdminSongRow({ song, busy, selected, onSelect, onEdit, onDelete }) {
  const player = useMusicPlayer();
  const playing = player.playing && player.song?._id === song._id;
  const artist = song.artistDetails?.name ?? song.artist;
  const released = Date.parse(song.releaseDate);
  return <tr>
    <td><input type="checkbox" checked={selected} onChange={onSelect} aria-label={`Chọn ${song.title}`} /></td>
    <th scope="row"><div className="manage-track">
      <AlbumCover coverImage={song.coverImage} />
      <div><Link title={song.title} to={`/songs/${encodeURIComponent(song._id)}`}>{song.title}</Link><small>{artist}</small></div>
      {song.audioFile && <button type="button" className="manage-preview" aria-label={`${playing ? "Dừng" : "Nghe thử"} ${song.title}`}
        onClick={() => player.song?._id === song._id ? player.toggle() : player.playSong(song)}>{playing ? "Ⅱ" : "▶"}</button>}
    </div></th>
    <td className="manage-secondary">{artist || "—"}</td><td className="manage-secondary">{song.albumDetails?.name ?? song.album ?? "—"}</td>
    <td className="manage-genre"><span>{song.genre || "—"}</span></td><td className="manage-duration">{song.duration || "—"}</td>
    <td className="manage-secondary">{Number.isFinite(song.totalListens) ? formatNumber.format(song.totalListens) : "—"}</td>
    <td className="manage-secondary">{Number.isFinite(released) ? shortDate.format(released) : "—"}</td>
    <td><div className="manage-actions">
      <button type="button" disabled={busy} onClick={onEdit} aria-label={`Sửa ${song.title}`} title="Chỉnh sửa"><Pencil size={16} /></button>
      <button type="button" disabled={busy} onClick={onDelete} aria-label={`Xóa ${song.title}`} title="Xóa"><Trash2 size={16} /></button>
    </div></td>
  </tr>;
}

function ConfirmDelete({ target, busy, error, count, close, confirm }) {
  const dialog = useRef(null);
  const [phrase, setPhrase] = useState("");
  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return <dialog ref={dialog} className="manage-confirm" aria-labelledby="manage-confirm-title" onCancel={event => {
    event.preventDefault();
    if (!busy) close();
  }}>
    <h2 id="manage-confirm-title">{target.song ? "Xóa bài hát" : "Xóa toàn bộ bài hát"}</h2>
    {target.song && <AlbumCover coverImage={target.song.coverImage} />}
    <p>{target.song ? `“${target.song.title}” sẽ bị xóa khỏi thư viện.` : `Thao tác này áp dụng cho toàn bộ thư viện (${formatNumber.format(count)} bài hiện tại).`}</p>
    {!target.song && <label>Nhập <strong>XÓA TOÀN BỘ</strong> để xác nhận<input value={phrase} onChange={event => setPhrase(event.target.value)} /></label>}
    <SongError error={error} />
    <div className="manage-actions"><button type="button" autoFocus disabled={busy} onClick={close}>Hủy</button>
      <button type="button" className="manage-danger" disabled={busy || (!target.song && phrase.trim() !== "XÓA TOÀN BỘ")} onClick={confirm}>{busy ? "Đang xóa…" : "Xác nhận xóa"}</button></div>
  </dialog>;
}

function formatError(error) {
  const details = error?.response?.data?.errors;
  return {
    message: getErrorMessage(error, "Không thể hoàn tất thao tác."),
    details: Array.isArray(details) ? details.map((item) => typeof item === "string" ? item : item?.message || item?.msg).filter(Boolean) : [],
  };
}

function SongError({ error }) {
  if (!error) return null;
  return (
    <div className="song-admin__error" role="alert">
      <p>{error.message}</p>
      {error.details?.length > 0 && <ul>{error.details.map((line, index) => <li key={index}>{line}</li>)}</ul>}
    </div>
  );
}

function useEditorFile(fallback) {
  const [selection, setSelection] = useState(null);
  useEffect(() => () => { if (selection) URL.revokeObjectURL(selection.url); }, [selection]);
  function select(file) {
    setSelection(file ? { file, url: URL.createObjectURL(file) } : null);
  }
  return [selection?.file ?? null, select, selection?.url ?? fallback];
}

function EditorPreview({ song, audio, artwork, title, artist, album, genre, media }) {
  const player = useMusicPlayer();
  useEffect(() => {
    const element = media.current;
    if (player.playing && element && !element.paused) element.pause();
  }, [player.playing, media]);
  return <div className="manage-editor-preview">
    <AlbumCover coverImage={artwork} />
    <div><strong>{title || "Tên bài hát"}</strong><p>{[artist, album, genre].filter(Boolean).join(" · ")}</p></div>
    {audio && <audio key={audio} ref={media} src={audio} controls preload="metadata"
      aria-label={`Nghe thử ${song?.title ?? title ?? "bài hát"}`} onPlay={() => { if (player.playing) player.toggle(); }} />}
  </div>;
}

function SongEditor({ song, onCancel, onSaved, onBusy }) {
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(null);
  const [discard, setDiscard] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [title, setTitle] = useState(song?.title ?? "");
  const [genre, setGenre] = useState(song?.genre ?? "");
  const [artistSearch, setArtistSearch] = useState("");
  const [albumSearch, setAlbumSearch] = useState("");
  const [error, setError] = useState(null);
  const [removeCoverPreview, setRemoveCoverPreview] = useState(false);
  const [audioFile, setAudioFile, audio] = useEditorFile(getMediaUrl(song?.audioFile));
  const [coverFile, setCoverFile, artwork] = useEditorFile(removeCoverPreview ? null : getMediaUrl(song?.coverImage));
  const dialog = useRef(null);
  const previewMedia = useRef(null);
  const lyricsInput = useRef(null);
  const [lyricsStatus, setLyricsStatus] = useState("");
  const { response, status, message, retry: reloadArtists } = useSongRequest(artistApi.list);
  const artists = response?.data ?? [];
  const artistNameCounts = new Map();
  for (const { name } of artists) artistNameCounts.set(name, (artistNameCounts.get(name) ?? 0) + 1);
  const initialArtistId = song?.artistId ?? song?.artistDetails?._id ?? "";
  const artistName = song?.artistDetails?.name ?? song?.artist;
  const [artistId, setArtistId] = useState(initialArtistId);
  const { response: albumsResponse, status: albumsStatus, message: albumsMessage, retry: reloadAlbums } = useSongRequest(albumApi.list);
  const albums = albumsResponse?.data ?? [];
  const initialAlbumId = song?.albumId ?? song?.albumDetails?._id ?? "";
  const albumName = song?.albumDetails?.name ?? song?.album;
  const [albumId, setAlbumId] = useState(initialAlbumId);
  const managementTab = useRef(null);
  const initialDate = song?.releaseDate?.slice(0, 10) || "";
  const matches = (name, text) => name.toLocaleLowerCase("vi").includes(text.trim().toLocaleLowerCase("vi"));
  function requestClose() { if (dirty) setDiscard(true); else onCancel(); }
  function pick(file, image) {
    const pattern = image ? /\.(jpe?g|png|webp|gif)$/i : AUDIO_FILE_PATTERN;
    if (file && (!pattern.test(file.name) || !file.size || file.size > (image ? COVER_LIMIT : AUDIO_LIMIT))) {
      setError({ message: image ? "Ảnh bìa phải đúng định dạng và tối đa 5 MiB." : "Tệp nhạc phải là MP3, AAC, M4A hoặc MP4, tối đa 100 MiB." });
      return false;
    }
    setDirty(true); setError(null);
    if (image) { setCoverFile(file); if (file) setRemoveCoverPreview(false); }
    else setAudioFile(file);
    return true;
  }

  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  useEffect(() => {
    const refreshOnReturn = () => {
      const catalog = managementTab.current;
      managementTab.current = null;
      if (catalog === "artists") reloadArtists();
      if (catalog === "albums") reloadAlbums();
    };
    window.addEventListener("focus", refreshOnReturn);
    return () => window.removeEventListener("focus", refreshOnReturn);
  }, [reloadArtists, reloadAlbums]);

  function stampLyrics() {
    const media = previewMedia.current;
    const input = lyricsInput.current;
    if (!media || media.readyState === 0 || media.error || !Number.isFinite(media.currentTime)) {
      setLyricsStatus("Hãy tải bản nghe thử trước khi gắn mốc.");
      return;
    }
    const result = stampLyricLine(input.value, input.selectionStart, media.currentTime);
    if (!result) {
      setLyricsStatus("Hãy nhập lời và đặt con trỏ ở dòng cần gắn mốc.");
      return;
    }
    if (result.value.length > input.maxLength) {
      setLyricsStatus("Lời bài hát đã đạt giới hạn ký tự.");
      return;
    }
    input.value = result.value;
    input.focus({ preventScroll: true });
    input.setSelectionRange(result.cursor, result.cursor);
    setDirty(true);
    setLyricsStatus(`Đã gắn mốc ${result.mark}`);
  }

  async function save(event) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    const audio = audioFile ?? form.get("audioFile");
    const cover = coverFile ?? form.get("coverImage");
    const removeCover = form.has("removeCover");
    const hasAudio = Boolean(audio?.name);
    const hasCover = Boolean(cover?.name);
    const changes = {};
    for (const [field] of FIELDS) {
      const value = form.get(field).trim();
      if (!song || value !== (song[field] ?? "")) changes[field] = value;
    }
    for (const field of ["moods", "tags"]) {
      const values = [...new Set(form.get(field).split(",").map(s => s.trim().toLowerCase()).filter(Boolean))];
      if (JSON.stringify(values) !== JSON.stringify(song?.[field] ?? [])) changes[field] = values;
    }
    for (const field of ["description", "lyrics"]) {
      const value = form.get(field).trim();
      if (value !== (song?.[field] ?? "")) changes[field] = value || null;
    }
    if (artistId && artistId !== initialArtistId) changes.artistId = artistId;
    if (!song && !artistId) return setError({ message: "Hãy chọn nghệ sĩ." });
    if (changes.artistId && !artists.some(({ _id }) => _id === artistId)) {
      return setError({ message: "Hãy chọn một nghệ sĩ trong danh sách hiện tại." });
    }
    if (albumId !== initialAlbumId) {
      if (albumId && !albums.some(({ _id }) => _id === albumId)) {
        return setError({ message: "Hãy chọn một album trong danh sách hiện tại." });
      }
      changes.albumId = albumId || null;
    }
    const releaseDate = form.get("releaseDate");
    if (releaseDate !== initialDate) changes.releaseDate = releaseDate || null;

    if (!form.get("title").trim()) return setError({ message: "Hãy nhập tên bài hát." });
    if (!song && !hasAudio) return setError({ message: "Hãy chọn tệp nhạc." });
    if (hasAudio && (!AUDIO_FILE_PATTERN.test(audio.name) || audio.size > AUDIO_LIMIT || !audio.size)) {
      return setError({ message: "Tệp nhạc phải là MP3, AAC, M4A hoặc MP4, tối đa 100 MiB." });
    }
    if (hasCover && (!/\.(jpe?g|png|webp|gif)$/i.test(cover.name) || cover.size > COVER_LIMIT || !cover.size)) {
      return setError({ message: "Ảnh bìa phải là JPG, PNG, WEBP hoặc GIF, tối đa 5 MiB." });
    }
    if (removeCover && hasCover) return setError({ message: "Chọn ảnh bìa mới hoặc bỏ ảnh bìa hiện tại." });
    if (song && !hasAudio && !hasCover && !removeCover && !Object.keys(changes).length) {
      return setError({ message: "Bạn chưa thay đổi thông tin bài hát." });
    }

    setSaving(true);
    onBusy(true);
    setError(null);
    let savedUpload = false;
    try {
      const mode = hasAudio || hasCover ? (await songApi.getUploadMode()).data : null;
      if (mode?.blob) {
        if (hasAudio) changes.blobAudioUrl = await uploadSongBlob(audio, "audio", ({ percentage }) => setProgress({ label: "Tệp nhạc", percentage }));
        if (hasCover) changes.blobCoverUrl = await uploadSongBlob(cover, "cover", ({ percentage }) => setProgress({ label: "Ảnh bìa", percentage }));
        if (removeCover) changes.coverImage = null;
        if (song) await songApi.updateSong(song._id, changes);
        else await songApi.createSong(changes);
      } else if (mode) {
        if (mode.vercel) throw new Error("Backend chưa cấu hình Vercel Blob.");
        const data = new FormData();
        for (const [field, value] of Object.entries(changes)) data.set(field, Array.isArray(value) ? JSON.stringify(value) : value ?? "");
        if (hasAudio) data.set("audioFile", audio);
        if (hasCover) data.set("coverImage", cover);
        if (song) await songApi.updateSong(song._id, data);
        else await songApi.createSong(data);
        savedUpload = true;
        if (song && removeCover) await songApi.updateSong(song._id, { coverImage: null });
      } else {
        if (removeCover) changes.coverImage = null;
        await songApi.updateSong(song._id, changes);
      }
      onSaved(song ? "Đã cập nhật bài hát." : "Đã thêm bài hát.");
    } catch (reason) {
      const nextError = formatError(reason);
      if (savedUpload) onSaved("Đã lưu tệp và thông tin. Chưa bỏ được ảnh bìa.", nextError);
      else { setError(nextError); toast.error(nextError.message); }
    } finally {
      setSaving(false);
      setProgress(null);
      onBusy(false);
    }
  }

  return (
    <dialog className="song-studio manage-editor" ref={dialog} aria-labelledby="song-studio-title" onCancel={(event) => {
      event.preventDefault();
      if (!saving) requestClose();
    }} onClick={(event) => { if (event.target === event.currentTarget && !saving) requestClose(); }}>
      <form className="song-admin__editor" onSubmit={save} onChange={(event) => { if (event.target.name) setDirty(true); }} aria-busy={saving}>
        <header className="song-studio__header">
          <span aria-hidden="true"><AudioLines size={24} /></span>
          <div><h2 id="song-studio-title">{song ? "Sửa bài hát" : "Thêm bài hát"}</h2>
            <p>{song ? song.title : "Chuẩn bị bản nhạc mới cho thư viện."}</p></div>
          <button type="button" disabled={saving} onClick={requestClose} aria-label="Đóng form"><X size={21} aria-hidden="true" /></button>
        </header>
        <div className="song-studio__body">
          <fieldset className="manage-editor-info" disabled={saving}>
            <legend>Thông tin bài hát</legend>
            <div className="song-studio__fields">
              {FIELDS.map(([field, label, maxLength]) => (
                <label key={field} className={field === "title" ? "song-studio__wide" : undefined}>
                  {label}<input name={field} value={field === "title" ? title : genre} onChange={event => (field === "title" ? setTitle : setGenre)(event.target.value)} maxLength={maxLength} required={field === "title"} />
                </label>
              ))}
              <label>Nghệ sĩ
                <input type="search" aria-label="Tìm nghệ sĩ" placeholder="Tìm trong danh sách" value={artistSearch} onChange={event => setArtistSearch(event.target.value)} />
                <select name="artistId" value={artistId} onChange={(event) => setArtistId(event.target.value)} required={!song}>
                  <option value="" disabled={Boolean(initialArtistId)}>{artistName && !initialArtistId ? `${artistName} (chưa liên kết)` : "Chọn nghệ sĩ"}</option>
                  {initialArtistId && !artists.some(({ _id }) => _id === initialArtistId) &&
                    <option value={initialArtistId}>{artistName}</option>}
                  {artists.filter(({ _id, name }) => _id === artistId || matches(name, artistSearch)).map(({ _id, name }) => <option key={_id} value={_id}>
                    {artistNameCounts.get(name) > 1 ? `${name} · ${_id.slice(-6)}` : name}
                  </option>)}
                </select>
              </label>
              {status === "loading" && <p role="status">Đang tải nghệ sĩ…</p>}
              {(status === "error" || status === "missing") && <SongError error={{ message }} />}
              {status !== "loading" && <div className="song-studio__wide song-admin__actions">
                {status === "ready" && !artists.length && <Link className="song-admin__artist-link" to="/dashboard/artists" target="_blank" rel="noopener"
                  onClick={() => { managementTab.current = "artists"; }}><Plus size={16} aria-hidden="true" /> Thêm nghệ sĩ</Link>}
                <button type="button" onClick={reloadArtists}>Làm mới ↻</button>
              </div>}
              <label>Album
                <input type="search" aria-label="Tìm album" placeholder="Tìm trong danh sách" value={albumSearch} onChange={event => setAlbumSearch(event.target.value)} />
                <select name="albumId" value={albumId} onChange={(event) => setAlbumId(event.target.value)}>
                  <option value="">{albumName && !initialAlbumId ? `${albumName} (chưa liên kết)` : "Không gắn album"}</option>
                  {initialAlbumId && !albums.some(({ _id }) => _id === initialAlbumId) &&
                    <option value={initialAlbumId}>{albumName}</option>}
                  {albums.filter(({ _id, name }) => _id === albumId || matches(name, albumSearch)).map(({ _id, name }) => <option key={_id} value={_id}>{name}</option>)}
                </select>
              </label>
              <label className="song-studio__wide">Tâm trạng
                <input name="moods" defaultValue={song?.moods?.join(", ") ?? ""} placeholder="chill, focus" />
                <small>Phân cách bằng dấu phẩy. Chọn từ chill, sad, happy, romantic, energetic, relaxing, nostalgic, focus.</small>
              </label>
              <label className="song-studio__wide">Thẻ
                <input name="tags" defaultValue={song?.tags?.join(", ") ?? ""} placeholder="lofi, acoustic, cà phê" />
                <small>Tối đa 15 thẻ, mỗi thẻ tối đa 40 ký tự, phân cách bằng dấu phẩy.</small>
              </label>
              <label>Ngày phát hành<input name="releaseDate" type="date" defaultValue={initialDate} /></label>
              <label className="song-studio__wide">
                Mô tả bài hát (tùy chọn)
                <textarea name="description" rows={4} maxLength={2000} defaultValue={song?.description ?? ""} aria-describedby="song-description-help" />
                <small id="song-description-help">Tùy chọn, tối đa 2.000 ký tự. Để trống khi lưu để bỏ mô tả hiện tại.</small>
              </label>
              <div className="song-studio__wide song-studio__lyrics">
                <label htmlFor="song-editor-lyrics">Lời bài hát (tùy chọn)</label>
                <textarea id="song-editor-lyrics" ref={lyricsInput} name="lyrics" rows={6} maxLength={20000}
                  defaultValue={song?.lyrics ?? ""} aria-describedby="song-lyrics-help"
                  aria-keyshortcuts="Control+Enter Meta+Enter" onKeyDown={(event) => {
                    if (event.key !== "Enter" || (!event.ctrlKey && !event.metaKey) || event.nativeEvent.isComposing) return;
                    event.preventDefault();
                    if (!event.repeat) stampLyrics();
                  }} />
                <small id="song-lyrics-help">Bật bản nghe thử, đặt con trỏ ở dòng cần gắn mốc rồi nhấn Ctrl/Cmd + Enter hoặc dùng nút bên dưới.</small>
                <div className="song-studio__lyrics-actions">
                  <button type="button" disabled={!audio} onClick={stampLyrics}>Gắn mốc cho dòng</button>
                  <small role="status">{lyricsStatus}</small>
                </div>
              </div>
              {albumsStatus === "loading" && <p role="status">Đang tải album…</p>}
              {(albumsStatus === "error" || albumsStatus === "missing") && <SongError error={{ message: albumsMessage }} />}
              {albumsStatus !== "loading" && <div className="song-studio__wide song-admin__actions">
                <Link className="song-admin__artist-link" to="/dashboard/albums" target="_blank" rel="noopener"
                  onClick={() => { managementTab.current = "albums"; }}><Plus size={16} aria-hidden="true" /> Thêm album</Link>
                <button type="button" onClick={reloadAlbums}>Làm mới ↻</button>
              </div>}
            </div>
          </fieldset>
          <fieldset className="manage-editor-media" disabled={saving}>
            <legend>Bản nghe thử và tệp</legend>
            <EditorPreview song={song} artwork={artwork} audio={audio} media={previewMedia} title={title} genre={genre}
              artist={artists.find(item => item._id === artistId)?.name ?? artistName}
              album={albums.find(item => item._id === albumId)?.name ?? (albumId === initialAlbumId ? albumName : "")} />
            <div className="song-studio__uploads">
              <AdminUploadField name="audioFile" label="Tệp nhạc" accept={AUDIO_ACCEPT} hint="MP3, AAC, M4A hoặc MP4 · tối đa 100 MiB"
                file={audioFile} onFile={file => pick(file, false)} disabled={saving} Icon={FileAudio} />
              <AdminUploadField name="coverImage" label="Ảnh bìa" accept=".jpg,.jpeg,.png,.webp,.gif" hint="JPG, PNG, WEBP hoặc GIF · tối đa 5 MiB"
                file={coverFile} onFile={file => pick(file, true)}
                preview={removeCoverPreview ? null : getMediaUrl(song?.coverImage)} disabled={saving} Icon={Image} image />
            </div>
            {song?.coverImage && <label className="song-admin__check"><input name="removeCover" type="checkbox" disabled={Boolean(coverFile)}
              checked={removeCoverPreview} onChange={(event) => setRemoveCoverPreview(event.target.checked)} /> Bỏ ảnh bìa hiện tại</label>}
          </fieldset>
          <SongError error={error} />
          {progress && <label className="manage-upload-progress">{progress.label} · {Math.round(progress.percentage)}% <progress value={progress.percentage} max={100} /></label>}
        </div>
        {discard && <div className="manage-discard" role="alert">Bỏ thay đổi chưa lưu? <button type="button" onClick={() => setDiscard(false)}>Tiếp tục sửa</button><button type="button" onClick={onCancel}>Bỏ thay đổi</button></div>}
        <footer className="song-studio__footer">
          {dirty && <small>Thay đổi chưa lưu</small>}
          <button type="button" disabled={saving} onClick={onCancel}>Hủy</button>
          <button className="song-admin__primary" type="submit" disabled={saving}><Save size={17} aria-hidden="true" /> {saving ? "Đang lưu…" : song ? "Lưu thay đổi" : "Thêm bài hát"}</button>
        </footer>
      </form>
    </dialog>
  );
}

const initialFilters = { q: "", artist: "", album: "", genre: "", date: "" };

function StoragePanel() {
  const [state,setState] = useState(null);
  async function load() {
    setState({loading:true});
    try {
      const {data} = await api.get("/admin/storage");
      setState(data.data);
    } catch {
      setState({error:true});
    }
  }
  const mb = n => (n/1000000).toLocaleString("vi-VN",{maximumFractionDigits:2})+" MB";
  const modes = {vercel:"Vercel Blob",r2:"Cloudflare R2",auto:"Tự động"};
  return <details className="manage-storage" onToggle={event=>{
    if (event.currentTarget.open && !state) void load();
  }}>
    <summary>Dung lượng kho nhạc</summary>
    {state?.loading && <p role="status">Đang kiểm tra dung lượng…</p>}
    {state?.error && <p role="alert">Không tải được thông tin kho.</p>}
    {state?.stores && <>
      <p>Chế độ tải lên · {modes[state.mode] ?? "Kiểm tra cấu hình"}</p>
      {state.stores.map(store=><div key={store.provider}>
        <strong>{modes[store.provider]}</strong>
        {!store.configured ? "Chưa cấu hình" : !store.readable ? "Không đọc được dung lượng" :
          <span>{store.objects} tệp · {mb(store.bytes)} · Nhạc {mb(store.audioBytes)}</span>}
        {store.provider==="vercel" && state.mode==="auto" && store.readable && state.switchBytes>0 &&
          <small>Ngưỡng chuyển sang R2 · {mb(state.switchBytes)}{store.bytes>=state.switchBytes && " · Đã đạt ngưỡng"}</small>}
      </div>)}
    </>}
    <button type="button" disabled={state?.loading} onClick={load}>Kiểm tra lại</button>
    <small> Số liệu có thể trễ 60 giây.</small>
  </details>;
}

function AdminSongs({ initialQuery }) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(PAGE_SIZE);
  const [editor, setEditor] = useState(null);
  const [target, setTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState(() => ({ ...initialFilters, q: initialQuery }));
  const [draft, setDraft] = useState(initialQuery);
  const [sort, setSort] = useState("server");
  const [selection, setSelection] = useState([]);
  const stats = useSongRequest(requestStats);
  const overview = stats.response?.data;
  const query = JSON.stringify([filters, page, size]);
  const request = useCallback(async signal => {
    const options = { page, limit: size };
    const { date, ...fields } = filters;
    const criteria = Object.fromEntries(Object.entries(fields).filter(([, value]) => value));
    const response = date ? await songApi.getSongsByReleaseDate(date, options, { signal })
      : Object.keys(criteria).length ? await songApi.searchSongs({ ...options, ...criteria }, { signal })
        : await songApi.getAllSongs(options, { signal });
    return { ...response, query };
  }, [filters, query, page, size]);
  const { response, status, message, retry } = useSongRequest(request);
  const current = response?.query === query ? response : null;
  const busy = saving || deleting;
  const tracks = current?.data ?? [];
  const displayed = sort === "title" ? [...tracks].sort((a,b) => a.title.localeCompare(b.title,"vi"))
    : sort === "listens" ? [...tracks].sort((a,b) => (b.totalListens ?? 0)-(a.totalListens ?? 0)) : tracks;
  const selected = tracks.filter(track => selection.includes(track._id));
  const allSelected = tracks.length > 0 && selected.length === tracks.length;
  const filtered = Object.values(filters).some(Boolean);
  const libraryCount = overview?.overview.songs ?? (!filtered ? current?.pagination.total : null);

  useEffect(() => {
    if (draft.trim() === filters.q) return;
    const timer = setTimeout(() => {
      setFilters(current => ({ ...current, date: "", q: draft.trim() }));
      setPage(1);
      setSelection([]);
    }, 300);
    return () => clearTimeout(timer);
  }, [draft, filters.q]);

  function change(key, value) {
    setPage(1); setSelection([]);
    if (key === "date" && value) { setDraft(""); setFilters({ ...initialFilters, date: value }); }
    else setFilters(current => ({ ...current, date: "", [key]: value }));
  }

  function reset() { setDraft(""); setFilters(initialFilters); setPage(1); setSelection([]); }
  function refresh(nextPage = page) {
    setPage(nextPage); setSelection([]); retry(); stats.retry();
  }
  async function remove() {
    if (!target || deleting) return;
    const track = target.song;
    setDeleting(true); setError(null);
    try {
      const result = await (track ? songApi.deleteSong(track._id) : songApi.deleteAllSongs());
      toast.success(result.message || "Đã xóa bài hát.");
      setTarget(null);
      refresh(!track ? 1 : tracks.length === 1 ? Math.max(1, page - 1) : page);
    } catch (reason) {
      setError(formatError(reason));
      toast.error("Không thể xóa bài hát.");
    } finally { setDeleting(false); }
  }

  return <section className="manage-content">
    <header className="manage-heading"><div><p>MUSIC LIBRARY / MANAGEMENT</p><h1>Quản lý bài hát</h1><span>Quản lý, cập nhật và tổ chức thư viện âm nhạc của bạn.</span></div>
      <button type="button" className="manage-primary" disabled={busy} onClick={() => setEditor({})}><Plus size={17} /> Thêm bài hát</button>
    </header>
    <dl className="manage-metrics" aria-busy={stats.status === "loading"}>
      {[["Bài hát",overview?.overview.songs,Music2],["Lượt nghe · 30 ngày",overview?.listening.listens,AudioLines],["Nghệ sĩ",overview?.overview.artists,UserRound],["Album",overview?.overview.albums,Disc3]].map(([label,value,Icon]) =>
        <div key={label}><dt><Icon size={17} /> {label}</dt><dd>{Number.isFinite(value) ? formatNumber.format(value) : "—"}</dd></div>)}
    </dl>
    {["error","missing"].includes(stats.status) && <p className="manage-muted">Chưa tải được thống kê. <button type="button" onClick={stats.retry}>Thử lại</button></p>}
    <StoragePanel/>
    <div className="manage-table-panel">
      <div className="manage-toolbar">
        <label className="manage-search"><Search size={17} /><input type="search" aria-label="Tìm bài hát, nghệ sĩ, album hoặc thể loại" placeholder="Tìm trong thư viện…" maxLength={100} value={draft} onChange={event => setDraft(event.target.value)} /></label>
        <details><summary>Bộ lọc</summary><div className="manage-filters">
          {[["artist","Nghệ sĩ"],["album","Album"],["genre","Thể loại"]].map(([key,label]) => <label key={key}>{label}<input key={filters[key]} type="text" defaultValue={filters[key]} maxLength={100} onBlur={event => { if (event.target.value.trim() !== filters[key]) change(key,event.target.value.trim()); }} onKeyDown={event => { if (event.key === "Enter") event.target.blur(); }} /></label>)}
          <label>Ngày phát hành<input type="date" value={filters.date} onChange={event => change("date",event.target.value)} /></label>
          <small>Ngày phát hành là bộ lọc riêng vì API hiện tại xử lý theo endpoint khác.</small>
        </div></details>
        <select aria-label="Sắp xếp trong trang này" value={sort} onChange={event => setSort(event.target.value)}>
          <option value="server">Mới thêm</option><option value="title">Tên · trang này</option><option value="listens">Lượt nghe · trang này</option>
        </select>
      </div>
      {filtered && <div className="manage-chips">{Object.entries(filters).filter(([,value])=>value).map(([key,value]) => <button type="button" key={key} onClick={() => key==="q" ? setDraft("") : change(key,"")}>{value} <X size={13} /></button>)}<button type="button" onClick={reset}>Đặt lại</button></div>}
      {selected.length > 0 && <div className="manage-selection" role="status">{selected.length} bài đã chọn trong trang này <button type="button" onClick={() => setSelection([])}>Bỏ chọn</button></div>}
      {["error","missing"].includes(status) ? <div className="manage-empty"><SongError error={{ message }} /><button type="button" onClick={retry}>Thử lại</button></div>
      : !current ? <div className="manage-empty" role="status">Đang tải bài hát…{[1,2,3].map(i => <i className="manage-skeleton" key={i} />)}</div>
      : !tracks.length ? <div className="manage-empty"><Disc3 size={27} /><h2>{filtered ? "Không tìm thấy bài hát" : "Thư viện chưa có bài hát"}</h2>
        <button type="button" onClick={filtered ? reset : () => setEditor({})}>{filtered ? "Xóa bộ lọc" : "Thêm bài hát đầu tiên"}</button></div>
      : <div className="manage-table-wrap"><table>
        <thead><tr><th scope="col"><input type="checkbox" aria-label="Chọn tất cả bài ở trang này" checked={allSelected} onChange={() => setSelection(allSelected ? [] : tracks.map(track=>track._id))} /></th><th scope="col">Bài hát</th>
          <th scope="col" className="manage-secondary">Nghệ sĩ</th><th scope="col" className="manage-secondary">Album</th><th scope="col" className="manage-genre">Thể loại</th><th scope="col" className="manage-duration">Thời lượng</th><th scope="col" className="manage-secondary">Lượt nghe</th><th scope="col" className="manage-secondary">Phát hành</th><th scope="col">Thao tác</th></tr></thead>
        <tbody>{displayed.map(song => <AdminSongRow key={song._id} song={song} busy={busy} selected={selection.includes(song._id)}
          onSelect={() => setSelection(items => items.includes(song._id) ? items.filter(id=>id!==song._id) : [...items,song._id])}
          onEdit={() => setEditor(song)} onDelete={() => { setError(null); setTarget({ song }); }} />)}</tbody>
      </table></div>}
      <nav className="manage-pagination" aria-label="Phân trang bài hát">
        <span role="status">{current ? `${tracks.length} / ${formatNumber.format(current.pagination.total)} kết quả` : "Danh sách bài hát"}</span>
        <label>Mỗi trang <select value={size} onChange={event => {setSize(Number(event.target.value));setPage(1);setSelection([]);}}>{[12,24,48].map(value=><option key={value}>{value}</option>)}</select></label>
        <button type="button" disabled={busy || page <= 1} onClick={()=>{setPage(page-1);setSelection([]);}}>Trước</button>
        <span>Trang {page}</span><button type="button" disabled={busy || !current || page >= current.pagination.pages} onClick={()=>{setPage(page+1);setSelection([]);}}>Sau</button>
      </nav>
    </div>
    {libraryCount > 0 && <details className="manage-destructive"><summary>Thao tác nguy hiểm</summary><button type="button" disabled={busy} onClick={() => {setError(null);setTarget({});}}>Xóa toàn bộ bài hát</button></details>}
    {target && <ConfirmDelete target={target} busy={deleting} error={error} count={libraryCount} close={()=>setTarget(null)} confirm={remove} />}
    {editor && <SongEditor key={editor._id ?? "new"} song={editor._id ? editor : null} onBusy={setSaving}
      onCancel={() => setEditor(null)} onSaved={(note, saveError) => {
        setEditor(null);
        if (saveError) toast.warning(saveError.message); else toast.success(note);
        refresh(editor._id ? page : 1);
      }} />}
  </section>;
}

export default function DashboardPage() {
  const { currentUser, isLoading } = useAuth();
  const [params] = useSearchParams();
  const query = params.get("q")?.trim().slice(0, 100) ?? "";
  return <main className="manage-main">
    {isLoading ? <p role="status">Đang kiểm tra tài khoản…</p> : currentUser?.role === "admin"
      ? <AdminSongs key={`${currentUser._id ?? currentUser.id}:${query}`} initialQuery={query} />
      : <p>Bạn cần quyền quản trị để xem trang này. {!currentUser && <Link to="/login">Đăng nhập</Link>}</p>}
  </main>;
}
