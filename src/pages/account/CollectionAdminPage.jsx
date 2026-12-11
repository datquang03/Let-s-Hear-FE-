import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Image, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import useAuth from "../../contexts/useAuth";
import { getErrorMessage } from "../../utils/errorHandler";
import { getMediaUrl } from "../../utils/mediaUrl";
import useSongRequest from "../songs/useSongRequest";
import AdminUploadField from "./AdminUploadField";
import "./song-admin.css";

const IMAGE_LIMIT = 5 * 1024 ** 2;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const IMAGE_HINT = "JPG, PNG, WebP hoặc GIF · tối đa 5 MB";

function CollectionForm({ record, config, saving, onSave }) {
  const { label, imageField, imageLabel, validateFile } = config;
  const image = record?.[imageField];
  const [file, setFile] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [error, setError] = useState("");
  const [invalidImage, setInvalidImage] = useState(false);

  function selectImage(nextFile) {
    if (nextFile && (nextFile.size > IMAGE_LIMIT || !nextFile.size || !IMAGE_TYPES.has(nextFile.type) || validateFile?.(nextFile) === false)) {
      setInvalidImage(true);
      setFile(null);
      return false;
    }
    setError("");
    setInvalidImage(false);
    setFile(nextFile);
    if (nextFile) setRemoveImage(false);
  }

  function submit(event) {
    event.preventDefault();
    if (saving || invalidImage) return;
    const name = new FormData(event.currentTarget).get("name").trim();
    if (!name || name.length > 100) {
      setError(`Tên ${label} phải có từ 1 đến 100 ký tự.`);
      return;
    }

    const changes = {};
    if (!record || name !== record.name) changes.name = name;
    if (removeImage) changes[imageField] = null;
    if (file || Object.keys(changes).length) void onSave(changes, file);
    else setError(`Bạn chưa thay đổi thông tin ${label}.`);
  }

  return (
    <form id="collection-admin-form" onSubmit={submit} aria-busy={saving}>
      <fieldset disabled={saving}>
        <div className="song-studio__fields">
          <label className="song-studio__wide">Tên {label}
            <input name="name" defaultValue={record?.name ?? ""} maxLength={100} required onChange={() => setError("")} />
          </label>
          <div className="song-studio__wide">
            <AdminUploadField name={imageField} label={imageLabel} accept="image/jpeg,image/png,image/webp,image/gif" hint={IMAGE_HINT}
              file={file} onFile={selectImage} preview={removeImage ? null : getMediaUrl(image)} disabled={saving} Icon={Image} image />
            {image && <label className="song-admin__check">
              <input type="checkbox" checked={removeImage} disabled={Boolean(file)} onChange={(event) => {
                setRemoveImage(event.target.checked);
                setError("");
              }} /> Bỏ {imageLabel.toLocaleLowerCase("vi")} hiện tại
            </label>}
          </div>
        </div>
      </fieldset>
      {invalidImage && <div className="song-admin__error">
        <p role="alert">{imageLabel} phải là {IMAGE_HINT}.</p>
        <button type="button" disabled={saving} onClick={() => setInvalidImage(false)}>Bỏ tệp không hợp lệ</button>
      </div>}
      {error && <p className="song-admin__error" role="alert">{error}</p>}
    </form>
  );
}

function CollectionEditor({ id, config, onClose, onSaved }) {
  const { api, label, Icon } = config;
  const dialog = useRef(null);
  const request = useCallback((signal) => id ? api.get(id, { signal }) : Promise.resolve({ data: null }), [api, id]);
  const { status, response, message, retry } = useSongRequest(request);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  async function save(changes, file) {
    setSaving(true);
    setError("");
    try {
      const data = await config.payload(id, changes, file);
      if (id) await api.update(id, data);
      else await api.create(data);
      onSaved(id ? `Đã cập nhật ${label}.` : `Đã thêm ${label}.`);
    } catch (reason) {
      setError(getErrorMessage(reason, `Không thể lưu ${label}.`));
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} className="song-studio" aria-labelledby="collection-studio-title" onCancel={(event) => {
      event.preventDefault();
      if (!saving) onClose();
    }}>
      <div className="song-admin__editor">
        <header className="song-studio__header">
          <span aria-hidden="true"><Icon size={24} /></span>
          <h2 id="collection-studio-title">{id ? "Sửa" : "Thêm"} {label}</h2>
          <button type="button" disabled={saving} onClick={onClose} aria-label="Đóng form"><X size={21} aria-hidden="true" /></button>
        </header>
        <div className="song-studio__body">
          {status === "loading" && <p role="status">Đang tải {label}…</p>}
          {status === "ready" && <CollectionForm record={response.data} config={config} saving={saving} onSave={save} />}
          {(status === "error" || status === "missing") && <div className="song-admin__error">
            <p role="alert">{message}</p><button type="button" onClick={retry}>Thử lại</button>
          </div>}
          {error && <p className="song-admin__error" role="alert">{error}</p>}
        </div>
        <footer className="song-studio__footer">
          <button type="button" disabled={saving} onClick={onClose}>Hủy</button>
          <button type="submit" form="collection-admin-form" className="song-admin__primary" disabled={saving || status !== "ready"}>
            <Save size={17} aria-hidden="true" /> {saving ? "Đang lưu…" : `Lưu ${label}`}
          </button>
        </footer>
      </div>
    </dialog>
  );
}

function CollectionManager({ config }) {
  const { api, label, route, Icon, Cover } = config;
  const { status, response, message, retry } = useSongRequest(api.list);
  const [editor, setEditor] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function remove(record) {
    if (!window.confirm(`Xóa ${label} “${record.name}”? Các bài hát đã liên kết vẫn được giữ trong thư viện.`)) return;
    setDeleting(true);
    setNotice("");
    setError("");
    try {
      await api.remove(record._id);
      setNotice(`Đã xóa ${label}.`);
      retry();
    } catch (reason) {
      setError(getErrorMessage(reason, `Không thể xóa ${label}.`));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="song-admin" aria-labelledby="collection-admin-list-title">
      <header className="song-admin__toolbar">
        <div className="song-admin__heading">
          <span className="song-admin__heading-icon"><Icon size={23} aria-hidden="true" /></span>
          <h2 id="collection-admin-list-title">Danh sách {label}</h2>
        </div>
        <button type="button" className="song-admin__primary" disabled={deleting} onClick={() => setEditor({})}>
          <Plus size={17} aria-hidden="true" /> Thêm {label}
        </button>
      </header>
      {notice && <p role="status">{notice}</p>}
      {error && <p className="song-admin__error" role="alert">{error}</p>}
      {status === "loading" && <p role="status">Đang tải danh sách {label}…</p>}
      {(status === "missing" || status === "error") && <div className="song-admin__error">
        <p role="alert">{message}</p><button type="button" onClick={retry}>Thử lại</button>
      </div>}
      {status === "ready" && (response.data.length ? <ul className="song-admin__list collection-admin__list">
        {response.data.map((record) => <li key={record._id}>
          <div className="song-admin__track">
            <Cover {...record} />
            <Link to={`${route}/${encodeURIComponent(record._id)}`}>{record.name}</Link>
          </div>
          <div className="song-admin__actions">
            <button type="button" disabled={deleting} onClick={() => setEditor(record)} aria-label={`Sửa ${record.name}`}><Pencil size={15} aria-hidden="true" /> Sửa</button>
            <button type="button" disabled={deleting} onClick={() => remove(record)} className="song-admin__danger" aria-label={`Xóa ${record.name}`}><Trash2 size={15} aria-hidden="true" /> Xóa</button>
          </div>
        </li>)}
      </ul> : <p>Thư viện chưa có {label}.</p>)}
      {editor && <CollectionEditor key={editor._id ?? "new"} id={editor._id} config={config} onClose={() => setEditor(null)} onSaved={(note) => {
        setEditor(null);
        setNotice(note);
        setError("");
        retry();
      }} />}
    </section>
  );
}

export default function CollectionAdminPage({ config }) {
  const { currentUser, isLoading } = useAuth();
  return (
    <main className="dashboard-main">
      <header className="dashboard-masthead"><div><h1>Quản lý {config.label}</h1><p>{config.description}</p></div></header>
      {isLoading ? <p role="status">Đang kiểm tra tài khoản…</p> : currentUser?.role === "admin" ? (
        <CollectionManager key={currentUser._id ?? currentUser.id} config={config} />
      ) : <p className="song-admin">Bạn cần quyền quản trị để xem trang này. {!currentUser && <Link to="/login">Đăng nhập</Link>}</p>}
    </main>
  );
}
