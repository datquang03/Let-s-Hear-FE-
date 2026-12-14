import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

export default function AdminUploadField({ name, label, accept, hint, file, onFile, disabled, Icon, preview, image = false }) {
  const input = useRef(null);
  const imageRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    if (!file || !imageRef.current) return;
    const url = URL.createObjectURL(file);
    imageRef.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div className="song-studio__upload">
      <label className={`song-studio__drop${dragging ? " is-dragging" : ""}`}
        onDragOver={(event) => { event.preventDefault(); if (!disabled) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!disabled && event.dataTransfer.files[0]) {
            input.current.value = "";
            onFile(event.dataTransfer.files[0]);
          }
        }}>
        <span className="song-studio__upload-art" aria-hidden="true">
          <Icon size={25} />
          {image && file ? <img key="local" ref={imageRef} alt="" onError={(event) => { event.currentTarget.hidden = true; }} onLoad={(event) => { event.currentTarget.hidden = false; }} />
            : preview && <img key={preview} src={preview} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
        </span>
        <span className="song-studio__upload-copy">
          <strong>{label}</strong><span>{file?.name || "Kéo thả hoặc chọn tệp"}</span><small>{file ? `Đã chọn · ${(file.size / 1024 ** 2).toFixed(2)} MiB` : hint}</small>
        </span>
        <input ref={input} name={name} type="file" accept={accept} disabled={disabled} aria-label={label}
          onChange={(event) => {
            if (onFile(event.currentTarget.files[0] ?? null) === false) event.currentTarget.value = "";
          }} />
      </label>
      {file && <button className="song-studio__clear" type="button" disabled={disabled} onClick={() => {
        input.current.value = "";
        onFile(null);
      }}><X size={14} aria-hidden="true" /> Bỏ tệp đã chọn</button>}
    </div>
  );
}
