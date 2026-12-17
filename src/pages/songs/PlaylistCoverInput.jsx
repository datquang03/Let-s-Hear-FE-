import { useEffect, useRef, useState } from "react";
import { ImagePlus, RefreshCw, X } from "lucide-react";

const types = ["image/jpeg","image/png","image/webp","image/gif"];

export default function PlaylistCoverInput({ current, busy, progress, onPreview }) {
  const input = useRef(null);
  const [preview, setPreview] = useState("");
  const [remove, setRemove] = useState(false);
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState("");
  const [file, setFile] = useState(null);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function select(next, issue = "") {
    if (busy) return;
    if (next && (!types.includes(next.type) || !next.size || next.size > 5 * 1024 ** 2)) {
      issue = "Chọn ảnh JPG, PNG, WEBP hoặc GIF có dung lượng tối đa 5 MiB.";
    }
    if (!next || issue) input.current.value = "";
    input.current.setCustomValidity(issue);
    setError(issue);
    setRemove(false);
    const url = next && !issue ? URL.createObjectURL(next) : "";
    setFile(url ? next : null);
    setPreview(url);
    onPreview?.(url);
  }

  function drop(event) {
    event.preventDefault();
    setDrag(false);
    if (busy) return;
    const files = event.dataTransfer.files;
    if (files.length !== 1) return select(null, "Chỉ chọn một ảnh bìa.");
    input.current.files = files;
    select(files[0]);
  }

  const source = preview || (!remove && current);
  return <div className="ps-upload" data-drag={drag}
    onDragOver={event => { event.preventDefault(); if (!busy) setDrag(true); }}
    onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setDrag(false); }}
    onDrop={drop}>
    <input ref={input} className="ps-file" type="file" name="playlistCover" aria-label="Ảnh bìa playlist"
      tabIndex={-1} disabled={busy} accept={types.join(",")}
      onChange={event => { if (event.target.files.length) select(event.target.files[0]); }}/>
    <div>
      <button type="button" disabled={busy} onClick={() => input.current.click()}>
        {source ? <img src={source} alt="Ảnh bìa" onError={() => {
          if (preview) select(null,"Không đọc được ảnh. Vui lòng chọn tệp khác.");
        }}/> : <ImagePlus size={24}/>}
        <span>{source ? "Thay ảnh" : "Chọn ảnh hoặc kéo thả vào đây"}
          <small>{file ? file.name + " · " + (file.size / 1024 ** 2).toFixed(2) + " MiB" : "JPG, PNG, WEBP, GIF · Tối đa 5 MiB"}</small>
        </span>
      </button>
      {(file || current || error) && <button type="button" disabled={busy}
        aria-label={remove ? "Hoàn tác gỡ ảnh" : "Bỏ chọn ảnh"} onClick={() => {
          if (file || error) select(null);
          else setRemove(!remove);
        }}>{remove ? <RefreshCw size={17}/> : <X size={18}/>}</button>}
    </div>
    {remove && <input type="hidden" name="removeCover" value="yes"/>}
    <small>Ai có liên kết ảnh bìa đều có thể xem ảnh.</small>
    {error && <p role="alert">{error}</p>}
    {busy && preview && <progress aria-label="Tải ảnh bìa" max="100" value={progress}/>}
  </div>;
}
