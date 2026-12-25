import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Image, Pencil, Save, Trash2, UserRound, X } from "lucide-react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import albumApi from "../../services/albumApi";
import uploadSongBlob from "../../services/uploadSongBlob";
import artistApi from "../../services/artistApi";
import { getMediaUrl } from "../../utils/mediaUrl";
import { getErrorMessage } from "../../utils/errorHandler";

const formats = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const colorCache = new Map();
const fallback = "#57476e";
const motionAllowed = () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function ArtistPortrait({ artist, source, ref, onLoad }) {
  const url = source === undefined ? getMediaUrl(artist?.avatar) : source;
  const [failed, setFailed] = useState(null);
  const node = useRef(null);
  const name = artist?.name?.trim();
  const initials = name?.split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join("").toLocaleUpperCase("vi");

  useEffect(() => {
    const scope = node.current;
    const target = scope.closest(".artist-record, .artist-profile-tone") ?? scope;
    target.style.setProperty("--portrait-color", colorCache.get(url) ?? fallback);
    if (!url || failed === url || colorCache.has(url)) return;
    const image = new window.Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 12;
        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0, 12, 12);
        const colors = context.getImageData(0, 0, 12, 12).data;
        const sum = [0, 0, 0];
        let weight = 0;
        for (let i = 0; i < colors.length; i += 4) {
          if (!colors[i + 3]) continue;
          const rgb = [colors[i], colors[i + 1], colors[i + 2]];
          const amount = .15 + (Math.max(...rgb) - Math.min(...rgb)) / 255;
          rgb.forEach((value, channel) => { sum[channel] += value * amount; });
          weight += amount;
        }
        if (!weight) return;
        const color = `rgb(${sum.map(value => Math.round(value / weight)).join(" ")})`;
        target.style.setProperty("--portrait-color", color);
        if (!url.startsWith("blob:")) {
          if (colorCache.size >= 128) colorCache.delete(colorCache.keys().next().value);
          colorCache.set(url, color);
        }
      } catch { /* Images without canvas access keep the studio color. */ }
    };
    image.src = url;
    return () => { image.onload = null; };
  }, [url, failed]);

  return <span className="artist-portrait" data-flip-id={artist?._id ? `artist-portrait-${artist._id}` : undefined} aria-hidden="true" ref={element => {
    node.current = element;
    if (ref) ref.current = element;
  }}>
    {initials || <UserRound size="34%" />}
    {url && failed !== url && <img key={url} src={url} alt="" onError={() => setFailed(url)} onLoad={onLoad} />}
  </span>;
}

export function StudioModal({ label, kind, trigger, onClose, children }) {
  const dialog = useRef(null);
  const animation = useRef(null);
  const closing = useRef(false);
  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    if (motionAllowed()) animation.current = gsap.from(element.querySelector(".artist-dialog-inner"), {
      opacity: 0, y: 12, scale: .96, duration: .34, ease: "power3.out", clearProps: "opacity,transform",
    });
    return () => {
      animation.current?.kill();
      element.close();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [trigger]);

  function finish(callback = onClose) {
    if (closing.current) return;
    closing.current = true;
    if (!motionAllowed()) { callback(); return; }
    animation.current?.kill();
    animation.current = gsap.to(dialog.current.querySelector(".artist-dialog-inner"), {
      opacity: 0, y: 9, scale: .975, duration: .19, ease: "power2.in", onComplete: callback,
    });
  }

  return <dialog ref={dialog} className={`artist-dialog artist-dialog--${kind}`} aria-label={label} onCancel={event => {
    event.preventDefault();
    dialog.current.querySelector("[data-dialog-close]")?.click();
  }}>
    {/* eslint-disable-next-line react-hooks/refs -- The render callback wires finish to event handlers. */}
    {children(finish)}
  </dialog>;
}

export function DialogHeader({ label, dismiss, busy }) {
  return <header className="artist-dialog-heading"><h2>{label}</h2>
    <button type="button" data-dialog-close disabled={busy} onClick={dismiss} aria-label="Đóng"><X size={21} /></button>
  </header>;
}

const artistProfileFields = [
  ["realName", "Tên thật", 120],
  ["birthDate", "Ngày sinh"],
  ["nationality", "Quốc tịch", 100],
  ["hometown", "Quê quán", 120],
  ["biography", "Tiểu sử", 5000],
];

export function ArtistEditor({ artist, trigger, onClose, onSaved, Preview }) {
  const album = Boolean(Preview);
  const fields = album ? [["description", "Mô tả album (công khai)", 2000]] : artistProfileFields;
  const entity = album ? "album" : "nghệ sĩ";
  const artworkField = album ? "coverImage" : "avatar";
  const artworkLabel = album ? "ảnh bìa" : "ảnh đại diện";
  const [progress, setProgress] = useState(null);
  const [name, setName] = useState(artist?.name ?? "");
  const [profile, setProfile] = useState(() =>
    Object.fromEntries(fields.map(([field]) => [field, artist?.[field] ?? ""])),
  );
  const [selection, setSelection] = useState(null);
  const [remove, setRemove] = useState(false);
  const [dimensions, setDimensions] = useState("");
  const [drag, setDrag] = useState(false);
  const [circle, setCircle] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const input = useRef(null);
  const pending = useRef(false);

  useEffect(() => () => { if (selection) URL.revokeObjectURL(selection.url); }, [selection]);

  function select(file) {
    if (input.current) input.current.value = "";
    if (file && (!formats.includes(file.type) || (album && !/\.(jpe?g|png|webp|gif)$/i.test(file.name)) || file.size < 1 || file.size > 5 * 1024 ** 2)) {
      setError("Chọn ảnh JPG, PNG, WebP hoặc GIF có dung lượng tối đa 5 MB.");
      return;
    }
    setError("");
    setDimensions("");
    setProgress(null);
    setSelection(file ? { file, url: URL.createObjectURL(file) } : null);
    if (file) setRemove(false);
  }

  async function save(event, finish) {
    event.preventDefault();
    if (pending.current) return;
    const title = name.trim();
    if (!title || title.length > 100) { setError(`Tên ${entity} phải có từ 1 đến 100 ký tự.`); return; }
    const changes = {};
    if (title !== artist?.name) changes.name = title;
    for (const [field] of fields) {
      const value = profile[field].trim();
      if (value !== (artist?.[field] ?? "")) changes[field] = value || null;
    }
    if (remove) changes[artworkField] = null;
    if (!selection && !Object.keys(changes).length) { setError(`Bạn chưa thay đổi thông tin ${entity}.`); return; }

    let payload = changes;
    if (!album && (!artist || selection)) {
      payload = new FormData();
      for (const [field, value] of Object.entries(changes)) payload.set(field, value ?? "");
      if (selection) payload.set("avatar", selection.file);
    }
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      if (album && selection) {
        setProgress(0);
        payload.blobCoverUrl = await uploadSongBlob(selection.file, "cover", ({ percentage }) => setProgress(Math.round(percentage)));
      }
      const api = album ? albumApi : artistApi;
      const response = artist ? await api.update(artist._id, payload) : await api.create(payload);
      finish(() => { onSaved(response.data); onClose(); });
    } catch (reason) {
      setError(getErrorMessage(reason, `Không thể lưu ${entity}. Vui lòng thử lại.`));
      pending.current = false;
      setBusy(false);
    }
  }

  const label = artist ? `Chỉnh sửa ${entity}` : `Thêm ${entity}`;
  const dirty = name !== (artist?.name ?? "") || selection || remove ||
    (fields.some(([field]) => profile[field] !== (artist?.[field] ?? "")));
  const preview = selection?.url ?? (remove ? null : getMediaUrl(artist?.[artworkField]));

  const onPreviewLoad = event => {
    if (selection) setDimensions(`${event.currentTarget.naturalWidth} × ${event.currentTarget.naturalHeight} px`);
  };

  return <StudioModal label={label} kind={album ? "edit album-studio-editor" : "edit"} trigger={trigger} onClose={onClose}>{finish => {
    const dismiss = () => { if (!busy) { if (dirty) setConfirm(true); else finish(); } };
    return <div className="artist-dialog-inner">
      <DialogHeader label={label} dismiss={dismiss} busy={busy} />
      <form onSubmit={event => void save(event, finish)} aria-busy={busy}>
        <div className="artist-editor-layout">
          {Preview ? <Preview name={name} source={preview} onLoad={onPreviewLoad} /> : <section className={`artist-profile-tone artist-preview${circle ? " is-circle" : ""}`} aria-label="Xem trước hồ sơ">
            <div className="artist-preview-tools"><span>Xem trước hồ sơ</span><button type="button" aria-pressed={circle} onClick={() => setCircle(!circle)}>Ảnh tròn</button></div>
            <ArtistPortrait artist={{ name }} source={preview} onLoad={event => {
              if (selection) setDimensions(`${event.currentTarget.naturalWidth} × ${event.currentTarget.naturalHeight} px`);
            }} />
            <strong>{name.trim() || "Tên nghệ sĩ"}</strong>
          </section>}
          <fieldset disabled={busy || confirm}>
            <label className="artist-name-label">Tên {entity} <input autoFocus required maxLength={100} value={name}
              placeholder={`Nhập tên ${entity}`} onChange={event => { setName(event.target.value); setError(""); }} /><small>{name.length}/100</small></label>
            {!album && <small>Thông tin hồ sơ bên dưới là tùy chọn và sẽ hiển thị công khai trên trang nghệ sĩ.</small>}
            {fields.map(([field, label, maxLength]) => {
              const onChange = (event) => {
                setProfile({ ...profile, [field]: event.target.value });
                setError("");
              };
              return <label key={field} className="artist-name-label">
                {label}
                {field === "biography" || field === "description"
                  ? <textarea value={profile[field]} onChange={onChange} rows={5} maxLength={maxLength} />
                  : <input type={field === "birthDate" ? "date" : "text"} value={profile[field]} onChange={onChange} maxLength={maxLength} />}
              </label>;
            })}
            <label className={`artist-drop${drag ? " is-dragging" : ""}`}
              onDragOver={event => { event.preventDefault(); if (!busy) setDrag(true); }}
              onDragLeave={() => setDrag(false)} onDrop={event => {
                event.preventDefault(); setDrag(false);
                if (!busy && event.dataTransfer.files[0]) select(event.dataTransfer.files[0]);
              }}>
              <Image size={23} aria-hidden="true" />
              <span><strong>{selection ? "Đổi ảnh" : `Chọn hoặc kéo thả ${artworkLabel}`}</strong>
                <small>{selection ? selection.file.name : "JPG, PNG, WebP hoặc GIF · tối đa 5 MB"}</small>
                {selection && <small>{(selection.file.size / 1024 ** 2).toFixed(2)} MB{dimensions && ` · ${dimensions}`}</small>}</span>
              <input ref={input} type="file" aria-label={`Chọn ${artworkLabel}`} accept={formats.join(",")} onChange={event => {
                if (event.currentTarget.files[0]) select(event.currentTarget.files[0]);
              }} />
            </label>
            {selection && <button type="button" className="artist-secondary" onClick={() => select(null)}>Bỏ tệp đã chọn</button>}
            {artist?.[artworkField] && !selection && <label className="artist-remove-photo"><input type="checkbox" checked={remove} onChange={event => setRemove(event.target.checked)} /> Bỏ {artworkLabel} hiện tại</label>}
            {error && <p className="artist-error" role="alert">{error}</p>}
          </fieldset>
        </div>
        <footer className="artist-dialog-footer">
          {confirm ? <><p role="alert">Bỏ các thay đổi chưa lưu?</p><button type="button" className="artist-secondary" onClick={() => setConfirm(false)}>Tiếp tục chỉnh sửa</button>
            <button type="button" className="artist-danger" onClick={() => finish()}>Bỏ thay đổi</button></>
            : <><button type="button" className="artist-secondary" disabled={busy} onClick={dismiss}>Hủy</button>
              <button type="submit" className="artist-primary" disabled={busy}><Save size={17} /> {busy ? album && progress !== null && progress < 100 ? `Đang tải ảnh ${progress}%` : "Đang lưu…" : artist ? "Lưu thay đổi" : `Lưu ${entity}`}</button></>}
        </footer>
      </form>
    </div>;
  }}</StudioModal>;
}

function ArtistDetails({ artist, tracks, albums, shared, finish, onSwitch }) {
  const portrait = useRef(null);
  useEffect(() => {
    if (!shared || !portrait.current) return;
    const animation = Flip.from(shared, { targets: portrait.current, duration: .44, ease: "power3.out", scale: true, fade: true });
    return () => animation.progress(1).kill();
  }, [shared]);

  return <div className="artist-dialog-inner">
    <DialogHeader label="Hồ sơ nghệ sĩ" dismiss={() => finish()} />
    <div className="artist-profile-tone artist-detail-hero">
      <ArtistPortrait artist={artist} ref={portrait} />
      <div><h3>{artist.name}</h3>
        {tracks && <p>{tracks.length} bài hát · {albums.length} album liên quan{tracks.length > 0 && tracks.every(track => Number.isFinite(track.totalListens)) && ` · ${tracks.reduce((sum, track) => sum + track.totalListens, 0).toLocaleString("vi-VN")} lượt nghe`}</p>}
        <Link to={`/artists/${encodeURIComponent(artist._id)}`}>Xem trang nghệ sĩ</Link></div>
    </div>
    <div className="artist-detail-content">
      <h3>Bài hát</h3>
      {tracks === null ? <p>Chưa tải được dữ liệu liên kết.</p> : tracks.length ? <ul>{tracks.map(track =>
        <li key={track._id}><Link to={`/songs/${encodeURIComponent(track._id)}`}>{track.title}</Link>{track.duration && <span>{track.duration}</span>}</li>)}</ul>
        : <p>Nghệ sĩ này chưa có bài hát liên kết.</p>}
      {albums?.length > 0 && <><h3>Album liên quan</h3><ul>{albums.map(album =>
        <li key={album._id}><Link to={`/albums/${encodeURIComponent(album._id)}`}>{album.name || "Mở album"}</Link></li>)}</ul></>}
    </div>
    <footer className="artist-dialog-footer">
      <button type="button" className="artist-secondary" onClick={() => finish(() => onSwitch("delete"))}><Trash2 size={17} /> Xóa nghệ sĩ</button>
      <button type="button" className="artist-primary" onClick={() => finish(() => onSwitch("edit"))}><Pencil size={17} /> Chỉnh sửa</button>
    </footer>
  </div>;
}

export function ArtistDialog({ artist, kind, trigger, shared, tracks, albums, onClose, onDelete, onSwitch }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const deleting = kind === "delete";

  async function remove(finish) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await artistApi.remove(artist._id);
      finish(() => { onDelete(artist); onClose(); });
    } catch (reason) {
      setError(getErrorMessage(reason, "Không thể xóa nghệ sĩ. Vui lòng thử lại."));
      pending.current = false;
      setBusy(false);
    }
  }

  return <StudioModal label={deleting ? "Xác nhận xóa nghệ sĩ" : artist.name} kind={kind} trigger={trigger} onClose={onClose}>{finish =>
    deleting ? <div className="artist-dialog-inner">
      <DialogHeader label="Xóa nghệ sĩ?" dismiss={() => finish()} busy={busy} />
      <div className="artist-delete-body"><ArtistPortrait artist={artist} /><div><strong>{artist.name}</strong>
        <p>Hồ sơ sẽ bị xóa khỏi thư viện. Các bài hát và album liên quan vẫn được giữ lại.</p>
        {tracks && <p>{tracks.length} bài hát · {albums.length} album liên quan.</p>}
        {error && <p className="artist-error" role="alert">{error}</p>}</div></div>
      <footer className="artist-dialog-footer"><button type="button" autoFocus disabled={busy} className="artist-secondary" onClick={() => finish()}>Hủy</button>
        <button type="button" disabled={busy} className="artist-danger" onClick={() => void remove(finish)}><Trash2 size={17} /> {busy ? "Đang xóa…" : "Xóa nghệ sĩ"}</button></footer>
    </div> : <ArtistDetails artist={artist} tracks={tracks} albums={albums} shared={shared} finish={finish} onSwitch={onSwitch} />
  }</StudioModal>;
}
