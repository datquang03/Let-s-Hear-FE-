import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import { useLayoutEffect, useRef, useState } from "react";
import { Check, LoaderCircle, LockKeyhole, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { playlistApi } from "../../services/songApi";
import { getErrorMessage } from "../../utils/errorHandler";
import { usePalette } from "./useSongAtmosphere";
import PlaylistCoverInput from "./PlaylistCoverInput";
import PlaylistArtwork from "./PlaylistArtwork";
import { saveStyle, styles } from "./playlistAppearance";

export default function CreatePlaylistStudio({ owner, track, onCancel, onCreated }) {
  const { playlistAdded } = useMusicPlayer();
  const dialog = useRef(null);
  const artwork = useRef(null);
  const saving = useRef(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [preview, setPreview] = useState("");
  const [style, setStyle] = useState(0);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const palette = usePalette(preview);
  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    node.querySelector("[name=name]").focus({preventScroll:true});
    return () => node.close();
  }, []);

  function cancel() {
    if (saving.current) return;
    dialog.current.close();
    onCancel();
  }

  async function submit(event) {
    event.preventDefault();
    if (saving.current) return;
    const title = name.trim();
    if (title.length < 3) return setError("Tên playlist cần ít nhất 3 ký tự.");
    const form = new FormData(event.currentTarget);
    saving.current = true;
    setBusy(true);
    setError("");
    let item;
    try {
      const cover = await playlistApi.coverFields(form, setProgress);
      const result = await playlistApi.create({ name:title, description:description.trim(), isPublic:false, ...cover });
      item = result.data;
    } catch (reason) {
      saving.current = false;
      setBusy(false);
      setError(getErrorMessage(reason));
      return;
    }
    if (!preview) saveStyle(item._id,style);
    if (track) {
      try {
        await playlistApi.toggleSong(item._id,track.songId,true);
        playlistAdded(track.songId);
        toast.success("Đã tạo playlist và thêm bài hát");
      } catch (reason) {
        toast.error("Đã tạo playlist nhưng chưa thêm được bài hát. " + getErrorMessage(reason));
      }
    } else toast.success("Đã tạo playlist “" + item.name + "”");
    if (!dialog.current) return;
    const bounds = artwork.current.getBoundingClientRect();
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const exit = dialog.current.animate([{opacity:1},{opacity:0,transform:"translateY(12px)"}],
        {duration:160,fill:"forwards",easing:"ease-in"});
      await exit.finished.catch(() => {});
    }
    if (dialog.current) onCreated(item,bounds);
  }

  return <dialog ref={dialog} className="ps-dialog" aria-labelledby="ps-heading"
    onCancel={e => { e.preventDefault(); cancel(); }}
    onClick={e => { if (e.target === dialog.current) cancel(); }}>
    <form onSubmit={submit} aria-busy={busy}>
      <header>
        <h2 id="ps-heading">Tạo playlist mới</h2>
        <button type="button" aria-label="Đóng" disabled={busy} onClick={cancel}><X size={20}/></button>
      </header>
      <div className="ps-editor">
        <section className="ps-preview" aria-label="Xem trước playlist" style={palette}>
          <div ref={artwork}><PlaylistArtwork item={{coverImage:preview}} styleId={style}/></div>
          <div>
            <span><LockKeyhole size={13}/> Riêng tư</span>
            <h3>{name.trim() || "Playlist của bạn"}</h3>
            <p>{owner} · {track ? "1 bài" : "0 bài"}</p>
            {description.trim() && <p>{description}</p>}
          </div>
        </section>
        <fieldset disabled={busy}>
          <label>Tên playlist<input name="name" required maxLength={100} value={name}
            placeholder="Đặt tên cho playlist" onChange={e => setName(e.target.value)}/></label>
          <label>Mô tả <small>(tùy chọn)</small>
            <textarea value={description} rows={2} maxLength={500} onChange={e => setDescription(e.target.value)}
              placeholder="Bạn muốn nghe playlist này khi nào?"/>
          </label>
          <strong>Ảnh bìa</strong>
          <PlaylistCoverInput busy={busy} progress={progress} onPreview={setPreview}/>
          {!preview && <div className="ps-presets">
            <div>{styles.map((label,i) => <button type="button" key={label} aria-pressed={style === i}
              aria-label={label} title={label} onClick={() => setStyle(i)}>
              <PlaylistArtwork styleId={i}/>{style === i && <Check size={18}/>}
            </button>)}</div>
            <small>{styles[style]} · Mẫu bìa lưu trên trình duyệt này.</small>
          </div>}
          <p>Chỉ bạn có thể mở playlist. Bạn có thể chuyển sang công khai trong phần Chỉnh sửa.</p>
          {track && <p>Sẽ thêm bài “{track.title}” sau khi tạo.</p>}
        </fieldset>
      </div>
      <footer>
        {error && <p role="alert">{error}</p>}
        <button type="button" disabled={busy} onClick={cancel}>Hủy</button>
        <button type="submit" className="ps-primary" disabled={busy}>
          {busy ? <><LoaderCircle className="ps-spinner" size={17}/> Đang tạo…</> : <><Plus size={17}/>{track ? "Tạo và thêm bài" : "Tạo playlist"}</>}
        </button>
      </footer>
    </form>
  </dialog>;
}
