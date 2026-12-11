import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AudioLines, Disc3, FileAudio, Headphones, Image, Library, Pencil, Plus, Save, Trash2, X } from "lucide-react";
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

const PAGE_SIZE = 12;
const FIELDS = [["title", "Tên bài hát", 200], ["genre", "Thể loại", 50]];
const AUDIO_LIMIT = 100 * 1024 ** 2;
const COVER_LIMIT = 5 * 1024 ** 2;
const formatNumber = new Intl.NumberFormat("vi-VN");
const WAVE = [16, 31, 44, 28, 63, 49, 78, 100, 65, 46, 73, 35, 51, 25, 17];

function AdminSongRow({ song, busy, onEdit, onDelete }) {
  const cover = getMediaUrl(song.coverImage);
  return (
    <li>
      <div className="song-admin__track">
        <span className="song-admin__cover" aria-hidden="true">
          <Disc3 size={21} />
          {cover && <img key={cover} src={cover} alt="" loading="lazy" onError={(event) => { event.currentTarget.hidden = true; }} />}
        </span>
        <div>
          <Link to={"/songs/" + encodeURIComponent(song._id)}>{song.title}</Link>
          <small>{[song.artistDetails?.name ?? song.artist, song.genre].filter(Boolean).join(" · ")}</small>
        </div>
      </div>
      <div className="song-admin__track-meta">
        {song.duration && <span>{song.duration}</span>}
        {Number.isFinite(song.totalListens) && <span><Headphones size={15} aria-hidden="true" /> {formatNumber.format(song.totalListens)} lượt nghe</span>}
      </div>
      <div className="song-admin__actions">
        <button type="button" disabled={busy} onClick={onEdit} aria-label={`Sửa ${song.title}`}><Pencil size={15} aria-hidden="true" /> Sửa</button>
        <button className="song-admin__danger" type="button" disabled={busy} onClick={onDelete} aria-label={`Xóa ${song.title}`}><Trash2 size={15} aria-hidden="true" /> Xóa</button>
      </div>
    </li>
  );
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

function SongEditor({ song, onCancel, onSaved, onBusy }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [audioFile, setAudioFile] = useState(null);
  const [coverFile, setCoverFile] = useState(null);
  const [removeCoverPreview, setRemoveCoverPreview] = useState(false);
  const dialog = useRef(null);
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
    if (hasAudio && (!/\.(mp3|mp4)$/i.test(audio.name) || audio.size > AUDIO_LIMIT || !audio.size)) {
      return setError({ message: "Tệp nhạc phải là MP3 hoặc MP4, tối đa 100 MiB." });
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
        if (hasAudio) changes.blobAudioUrl = await uploadSongBlob(audio, "audio");
        if (hasCover) changes.blobCoverUrl = await uploadSongBlob(cover, "cover");
        if (removeCover) changes.coverImage = null;
        if (song) await songApi.updateSong(song._id, changes);
        else await songApi.createSong(changes);
      } else if (mode) {
        if (mode.vercel) throw new Error("Backend chưa cấu hình Vercel Blob.");
        const data = new FormData();
        for (const [field, value] of Object.entries(changes)) data.set(field, value ?? "");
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
      else setError(nextError);
    } finally {
      setSaving(false);
      onBusy(false);
    }
  }

  return (
    <dialog className="song-studio" ref={dialog} aria-labelledby="song-studio-title" onCancel={(event) => {
      event.preventDefault();
      if (!saving) onCancel();
    }} onClick={(event) => { if (event.target === event.currentTarget && !saving) onCancel(); }}>
      <form className="song-admin__editor" onSubmit={save} aria-busy={saving}>
        <header className="song-studio__header">
          <span aria-hidden="true"><AudioLines size={24} /></span>
          <div><h2 id="song-studio-title">{song ? "Sửa bài hát" : "Thêm bài hát"}</h2>
            <p>{song ? song.title : "Chuẩn bị bản nhạc mới cho thư viện."}</p></div>
          <button type="button" disabled={saving} onClick={onCancel} aria-label="Đóng form"><X size={21} aria-hidden="true" /></button>
        </header>
        <div className="song-studio__body">
          <fieldset disabled={saving}>
            <legend>Thông tin bài hát</legend>
            <div className="song-studio__fields">
              {FIELDS.map(([field, label, maxLength]) => (
                <label key={field} className={field === "title" ? "song-studio__wide" : undefined}>
                  {label}<input name={field} defaultValue={song?.[field] ?? ""} maxLength={maxLength} required={field === "title"} />
                </label>
              ))}
              <label>Nghệ sĩ
                <select name="artistId" value={artistId} onChange={(event) => setArtistId(event.target.value)} required={!song}>
                  <option value="" disabled={Boolean(initialArtistId)}>{artistName && !initialArtistId ? `${artistName} (chưa liên kết)` : "Chọn nghệ sĩ"}</option>
                  {initialArtistId && !artists.some(({ _id }) => _id === initialArtistId) &&
                    <option value={initialArtistId}>{artistName}</option>}
                  {artists.map(({ _id, name }) => <option key={_id} value={_id}>
                    {artistNameCounts.get(name) > 1 ? `${name} · ${_id.slice(-6)}` : name}
                  </option>)}
                </select>
              </label>
              {status === "loading" && <p role="status">Đang tải nghệ sĩ…</p>}
              {(status === "error" || status === "missing") && <SongError error={{ message }} />}
              {status !== "loading" && <div className="song-studio__wide song-admin__actions">
                {status === "ready" && !artists.length && <Link className="song-admin__artist-link" to="/dashboard/artists" target="_blank" rel="noopener"
                  onClick={() => { managementTab.current = "artists"; }}><Plus size={16} aria-hidden="true" /> Thêm nghệ sĩ</Link>}
                <button type="button" onClick={reloadArtists}>Tải lại danh sách nghệ sĩ</button>
              </div>}
              <label>Album
                <select name="albumId" value={albumId} onChange={(event) => setAlbumId(event.target.value)}>
                  <option value="">{albumName && !initialAlbumId ? `${albumName} (chưa liên kết)` : "Không gắn album"}</option>
                  {initialAlbumId && !albums.some(({ _id }) => _id === initialAlbumId) &&
                    <option value={initialAlbumId}>{albumName}</option>}
                  {albums.map(({ _id, name }) => <option key={_id} value={_id}>{name}</option>)}
                </select>
              </label>
              <label>Ngày phát hành<input name="releaseDate" type="date" defaultValue={initialDate} /></label>
              {albumsStatus === "loading" && <p role="status">Đang tải album…</p>}
              {(albumsStatus === "error" || albumsStatus === "missing") && <SongError error={{ message: albumsMessage }} />}
              {albumsStatus !== "loading" && <div className="song-studio__wide song-admin__actions">
                <Link className="song-admin__artist-link" to="/dashboard/albums" target="_blank" rel="noopener"
                  onClick={() => { managementTab.current = "albums"; }}><Plus size={16} aria-hidden="true" /> Thêm album</Link>
                <button type="button" onClick={reloadAlbums}>Tải lại danh sách album</button>
              </div>}
            </div>
          </fieldset>
          <fieldset disabled={saving}>
            <legend>Tệp tải lên</legend>
            <div className="song-studio__uploads">
              <AdminUploadField name="audioFile" label="Tệp nhạc" accept=".mp3,.mp4" hint="MP3 hoặc MP4 · tối đa 100 MiB"
                file={audioFile} onFile={setAudioFile} disabled={saving} Icon={FileAudio} />
              <AdminUploadField name="coverImage" label="Ảnh bìa" accept=".jpg,.jpeg,.png,.webp,.gif" hint="JPG, PNG, WEBP hoặc GIF · tối đa 5 MiB"
                file={coverFile} onFile={(file) => { setCoverFile(file); if (file) setRemoveCoverPreview(false); }}
                preview={removeCoverPreview ? null : getMediaUrl(song?.coverImage)} disabled={saving} Icon={Image} image />
            </div>
            {song?.coverImage && <label className="song-admin__check"><input name="removeCover" type="checkbox" disabled={Boolean(coverFile)}
              checked={removeCoverPreview} onChange={(event) => setRemoveCoverPreview(event.target.checked)} /> Bỏ ảnh bìa hiện tại</label>}
          </fieldset>
          <SongError error={error} />
        </div>
        <footer className="song-studio__footer">
          <button type="button" disabled={saving} onClick={onCancel}>Hủy</button>
          <button className="song-admin__primary" type="submit" disabled={saving}><Save size={17} aria-hidden="true" /> {saving ? "Đang lưu…" : "Lưu bài hát"}</button>
        </footer>
      </form>
    </dialog>
  );
}

function AdminSongs() {
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState("");
  const request = useCallback((signal) => songApi.getAllSongs({ page, limit: PAGE_SIZE }, { signal }), [page]);
  const { response, status, message: loadError, retry } = useSongRequest(request);
  const current = response?.pagination.page === page ? response : null;
  const busy = saving || deleting;

  function refresh(nextPage = page) {
    setPage(nextPage);
    retry();
  }

  async function remove(song) {
    if (!window.confirm(song ? `Xóa bài hát “${song.title}” khỏi thư viện?` : "Xóa toàn bộ bài hát khỏi thư viện?")) return;
    setDeleting(true);
    setMessage("");
    setError(null);
    try {
      const result = await (song ? songApi.deleteSong(song._id) : songApi.deleteAllSongs());
      setMessage(result.message);
      setEditor(null);
      refresh(!song ? 1 : current?.data.length === 1 ? Math.max(1, page - 1) : page);
    } catch (reason) {
      setError(formatError(reason));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="song-admin" aria-labelledby="song-admin-list-title">
      {current && (
        <dl className="song-admin__metrics">
          <div><Library size={20} aria-hidden="true" /><dt>Tổng bài hát</dt><dd>{formatNumber.format(current.pagination.total)}</dd></div>
          <div><Headphones size={20} aria-hidden="true" /><dt>Lượt nghe trên trang này</dt><dd>{formatNumber.format(current.data.reduce((total, song) => total + (song.totalListens || 0), 0))}</dd></div>
        </dl>
      )}
      <header className="song-admin__toolbar">
        <div className="song-admin__heading">
          <span className="song-admin__heading-icon"><Library size={23} aria-hidden="true" /></span>
          <div><h2 id="song-admin-list-title">Kho bài hát</h2><p>{current ? `${formatNumber.format(current.pagination.total)} bài hát trong thư viện` : "Danh sách bài hát"}</p></div>
        </div>
        <div className="song-admin__actions">
          <button className="song-admin__primary" type="button" disabled={busy} onClick={() => setEditor({})}><Plus size={17} aria-hidden="true" /> Thêm bài hát</button>
          <button className="song-admin__danger" type="button" disabled={busy || !current?.pagination.total} onClick={() => remove()}><Trash2 size={16} aria-hidden="true" /> Xóa toàn bộ</button>
        </div>
      </header>
      {message && <p role="status">{message}</p>}
      <SongError error={error} />
      {editor && <SongEditor key={editor._id ?? "new"} song={editor._id ? editor : null} onBusy={setSaving}
        onCancel={() => setEditor(null)} onSaved={(note, saveError = null) => {
          setEditor(null);
          setMessage(note);
          setError(saveError);
          refresh(editor._id ? page : 1);
        }} />}
      {status === "loading" || (status === "ready" && !current) ? <p role="status">Đang tải bài hát…</p> : null}
      {(status === "error" || status === "missing") && <><SongError error={{ message: loadError }} /><button type="button" onClick={retry}>Thử lại</button></>}
      {current && (
        <>
          {current.data.length ? <ul className="song-admin__list">
            {current.data.map((song) => <AdminSongRow key={song._id} song={song} busy={busy} onEdit={() => setEditor(song)} onDelete={() => remove(song)} />)}
          </ul> : <p>{current.pagination.total ? "Trang này không có bài hát." : "Thư viện chưa có bài hát."}</p>}
          {(page > 1 || page < current.pagination.pages) && (
            <nav className="song-admin__actions" aria-label="Phân trang quản trị">
              <button type="button" disabled={busy || page <= 1} onClick={() => setPage(page - 1)}>Trang trước</button>
              <span>Trang {page} / {Math.max(1, current.pagination.pages)}</span>
              <button type="button" disabled={busy || page >= current.pagination.pages} onClick={() => setPage(page + 1)}>Trang sau</button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}

export default function DashboardPage() {
  const { currentUser, isLoading } = useAuth();
  return (
    <main className="dashboard-main">
      <header className="dashboard-masthead">
        <div><h1>Quản lý bài hát</h1><p>Thêm bài mới và quản lý nội dung trong thư viện Let’s Hear.</p></div>
        <div className="dashboard-masthead__wave" aria-hidden="true">{WAVE.map((height, index) => <i key={index} style={{ "--wave-height": `${height}%`, "--wave-delay": `${index * -.09}s` }} />)}</div>
      </header>
      {isLoading ? <p role="status">Đang kiểm tra tài khoản…</p> : currentUser?.role === "admin" ? <AdminSongs key={currentUser._id ?? currentUser.id} /> : (
        <p className="song-admin">Bạn cần quyền quản trị để xem trang này. {!currentUser && <Link to="/login">Đăng nhập</Link>}</p>
      )}
    </main>
  );
}
