import { useEffect, useRef, useState } from "react";

export default function PlaylistCoverInput({ current, busy, progress }) {
  const input = useRef(null);
  const [preview, setPreview] = useState("");
  const [remove, setRemove] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function change(event) {
    const file = event.target.files[0];
    const invalid = file && (!["image/jpeg", "image/png", "image/gif", "image/webp"].includes(file.type)
      || !file.size || file.size > 5 * 1024 ** 2);
    const message = invalid ? "Chọn ảnh JPG, PNG, WEBP hoặc GIF có dung lượng tối đa 5 MiB." : "";
    event.target.setCustomValidity(message);
    setError(message);
    setRemove(false);
    setPreview(file && !invalid ? URL.createObjectURL(file) : "");
  }

  const source = preview || (!remove && current);
  return <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", width: "100%" }}>
    {source && <img alt="Xem trước ảnh bìa playlist" src={source} width={80} height={80}
      style={{ objectFit: "cover", borderRadius: 12 }} />}
    <label style={{ display: "grid", gap: 6, maxWidth: "100%" }}>Ảnh bìa playlist (tùy chọn)
      <input ref={input} type="file" name="playlistCover" disabled={busy} onChange={change}
        style={{ maxWidth: "100%", minWidth: 0, cursor: "pointer" }}
        accept="image/jpeg,image/png,image/webp,image/gif" />
      <small>JPG, PNG, WEBP, GIF · Tối đa 5 MiB. Ai có link ảnh cũng xem được.</small>
    </label>
    {(preview || error) ? <button type="button" disabled={busy} onClick={() => {
      input.current.value = "";
      input.current.setCustomValidity("");
      setPreview("");
      setError("");
    }}>Bỏ chọn</button> : current && <button type="button" disabled={busy}
      onClick={() => setRemove(!remove)}>{remove ? "Hoàn tác" : "Gỡ ảnh bìa"}</button>}
    {remove && <input type="hidden" name="removeCover" value="yes" />}
    {error && <span role="alert">{error}</span>}
    {busy && preview && <progress aria-label="Tải ảnh bìa" max={100} value={progress} />}
  </div>;
}
