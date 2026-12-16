import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import OnlineDot from "../../components/OnlineDot";
import { BadgeCheck, Camera, ChevronLeft, ChevronRight, LockKeyhole, LockKeyholeOpen, Pencil, RefreshCw, Search, ShieldCheck, Trash2, Users, X } from "lucide-react";
import { toast } from "sonner";
import useAuth from "../../contexts/useAuth";
import userApi from "../../services/userApi";
import { getMediaUrl } from "../../utils/mediaUrl";
import { getErrorMessage } from "../../utils/errorHandler";
import "./user-admin.css";

const pageSize = 10;
const roles = { user: "Người nghe", admin: "Quản trị viên" };
const types = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const date = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Bangkok" });
const displayDate = value => Number.isFinite(Date.parse(value)) ? date.format(new Date(value)) : "—";
const normalize = text => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
const errors = {
  401: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
  403: "Bạn không có quyền quản lý người dùng.",
  404: "Tài khoản không còn tồn tại.",
};

function Avatar({ user, preview, removed }) {
  const src = removed ? null : preview || getMediaUrl(user.avatar);
  return <span className="ua-avatar" aria-hidden="true">
    {user.username?.trim().charAt(0).toUpperCase() || "?"}
    {src && <img key={src} src={src} alt="" onError={e => { e.currentTarget.hidden = true; }} />}
  </span>;
}

function AccessNotice({ status }) {
  return <p className="ua-notice" role="alert">{errors[status]} {status === 401 &&
    <Link to="/login" state={{ from: "/dashboard/users" }}>Đăng nhập</Link>}</p>;
}

function UserDialog({ selection, users, ownId, onUpdate, onClose, onFailure }) {
  const { row, statusOnly } = selection;
  const self = row._id === ownId;
  const dialog = useRef(null);
  const file = useRef(null);
  const pending = useRef(false);
  const [user, setUser] = useState(statusOnly ? row : null);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [photo, setPhoto] = useState(null);
  const [removed, setRemoved] = useState(false);
  const [confirm, setConfirm] = useState(statusOnly);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const action = row.isActive ? "Khóa" : "Mở khóa";

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);
  useEffect(() => {
    if (statusOnly) return;
    const controller = new AbortController();
    userApi.get(row._id, controller.signal).then(({ data }) => {
      if (controller.signal.aborted) return;
      if (data?._id !== row._id) throw new Error("Dữ liệu tài khoản không hợp lệ.");
      setUser(data);
      setName(data.username);
      setRole(data.role);
    }).catch(reason => {
      if (!controller.signal.aborted && !onFailure(reason,row._id)) {
        setError(getErrorMessage(reason, "Không thể tải hồ sơ."));
      }
    });
    return () => controller.abort();
  }, [attempt, row._id, statusOnly, onFailure]);

  const trimmed = name.trim();
  const invalid = trimmed.length < 3 || trimmed.length > 30;
  const duplicate = user && trimmed !== user.username && users.some(other => other._id !== row._id && other.username === trimmed);
  const changes = {};
  if (user && !statusOnly) {
    if (trimmed !== user.username) changes.username = trimmed;
    if (!self && role !== user.role) changes.role = role;
    if (removed && user.avatar) changes.avatar = null;
  }
  const dirty = !!photo || Object.keys(changes).length > 0;
  const valid = statusOnly ? !self : dirty && !invalid && !duplicate && Object.hasOwn(roles, role);

  function choose(event) {
    const chosen = event.target.files?.[0];
    event.target.value = "";
    if (!chosen) return;
    if (!types.includes(chosen.type) || !chosen.size || chosen.size > 5 * 1024 ** 2) {
      setPhoto(null);
      setRemoved(false);
      setError("Chọn ảnh JPG, PNG, WEBP hoặc GIF có dung lượng tối đa 5 MB.");
      return;
    }
    setPhoto({ file: chosen, url: URL.createObjectURL(chosen) });
    setRemoved(false);
    setError("");
  }

  function apply({ data }) {
    if (data?._id !== row._id) throw new Error("Máy chủ chưa trả về hồ sơ đã lưu.");
    onUpdate(data);
    setUser(data);
    setName(data.username);
    setRole(data.role);
    setRemoved(false);
  }

  async function save(event) {
    event.preventDefault();
    if (pending.current || !valid || !user) return;
    if (changes.role && !confirm) { setConfirm(true); return; }
    pending.current = true;
    setBusy(true);
    setError("");
    setProgress(null);
    let savedProfile = false;
    try {
      if (statusOnly) {
        apply(await userApi.updateStatus(row._id, !row.isActive));
      } else {
        if (Object.keys(changes).length) {
          apply(await userApi.updateUser(row._id, changes));
          savedProfile = true;
        }
        if (photo) apply(await userApi.updateAvatar(row._id, photo.file, setProgress));
      }
      toast.success(statusOnly ? (row.isActive ? "Đã khóa tài khoản." : "Đã mở khóa tài khoản.") : "Đã cập nhật hồ sơ.");
      onClose();
    } catch (reason) {
      if (onFailure(reason, row._id)) return;
      if (!statusOnly) setConfirm(false);
      const message = reason.response?.status === 500 && changes.username
        ? "Không thể lưu. Hãy kiểm tra dữ liệu và tên người dùng có bị trùng không."
        : getErrorMessage(reason, "Không thể lưu thay đổi. Hãy thử lại.");
      setError(savedProfile ? "Hồ sơ đã lưu nhưng tải ảnh thất bại. Hãy thử lại ảnh." : message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function dismiss() {
    if (pending.current) return;
    if (confirm && !statusOnly) setConfirm(false);
    else onClose();
  }

  return <dialog className="ua-dialog" ref={dialog} aria-labelledby="ua-heading"
    onCancel={event => { event.preventDefault(); dismiss(); }}>
    <form onSubmit={save} aria-busy={busy}>
      <header><h2 id="ua-heading">{statusOnly ? action + " tài khoản" : confirm ? "Xác nhận đổi vai trò" : "Chỉnh sửa người dùng"}</h2>
        <button type="button" aria-label="Đóng" disabled={busy} onClick={dismiss}><X size={19} /></button>
      </header>
      {!user ? !error && <p role="status">Đang tải hồ sơ…</p> : confirm ?
        <div className="ua-confirm">
          <Avatar user={user} /><strong>{user.username}</strong><span>{user.email}</span>
          <p>{statusOnly ? (row.isActive ? "Tài khoản này sẽ không thể đăng nhập sau khi bị khóa." : "Cho phép tài khoản này đăng nhập trở lại?") :
            `Đổi vai trò từ ${roles[user.role]} thành ${roles[role]} và lưu các thay đổi trong hồ sơ?`}</p>
        </div> :
        <fieldset disabled={busy}>
          <div className="ua-photo">
            <Avatar user={user} preview={photo?.url} removed={removed} />
            <div>
              <input type="file" hidden ref={file} accept={types.join(",")} onChange={choose} />
              <button type="button" onClick={() => file.current.click()}><Camera size={17} /> Chọn ảnh</button>
              {(photo || removed) ? <button type="button" onClick={() => { setRemoved(false); setPhoto(null); setError(""); }}>Hoàn tác</button> :
                user.avatar && <button type="button" onClick={() => setRemoved(true)}><Trash2 size={16} /> Bỏ ảnh</button>}
              <small>{removed ? "Ảnh sẽ được xóa khi lưu." : "JPG, PNG, WEBP hoặc GIF · Tối đa 5 MB"}</small>
            </div>
          </div>
          <label>Tên người dùng
            <input required minLength={3} maxLength={30} value={name} aria-invalid={invalid || duplicate}
              onChange={event => { setName(event.target.value); setError(""); }} />
          </label>
          {invalid && <small role="alert">Tên người dùng phải có từ 3 đến 30 ký tự.</small>}
          {duplicate && <small role="alert">Tên người dùng đã được sử dụng.</small>}
          <div className="ua-email">Email <span>{user.email}</span>
            <small>{user.isEmailVerified ? "Đã xác minh" : "Chưa xác minh"} · Chỉ đọc</small>
          </div>
          <label>Vai trò
            <select value={role} disabled={self} onChange={event => { setRole(event.target.value); setError(""); }}>
              <option value="user">Người nghe</option><option value="admin">Quản trị viên</option>
            </select>
          </label>
          <small>{self ? "Bạn không thể thay đổi vai trò của chính mình." : "Cập nhật gần nhất: " + displayDate(user.updatedAt)}</small>
        </fieldset>}
      {error && <p role="alert">{error}</p>}
      {busy && photo && <progress value={progress ?? undefined} max="100" aria-label="Tải ảnh đại diện" />}
      <footer>
        <button type="button" disabled={busy} onClick={dismiss}>{confirm && !statusOnly ? "Quay lại" : "Hủy"}</button>
        {user ? <button className={statusOnly && row.isActive ? "ua-danger" : "ua-primary"} disabled={busy || !valid} type="submit">
          {busy ? "Đang lưu…" : statusOnly ? action : confirm ? "Xác nhận" : "Lưu thay đổi"}
        </button> : error && <button type="button" onClick={() => { setError(""); setAttempt(value => value + 1); }}>Thử lại</button>}
      </footer>
    </form>
  </dialog>;
}

function UserManager({ ownId }) {
  const { updateCurrentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [selection, setSelection] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    userApi.list(controller.signal).then(({ data }) => {
      if (!Array.isArray(data)) throw new Error("Danh sách người dùng không hợp lệ.");
      if (!controller.signal.aborted) setUsers(data);
    }).catch(reason => {
      if (!controller.signal.aborted) setError(reason);
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);

  const onFailure = useCallback((reason, id) => {
    const code = reason.response?.status;
    if (code === 401 || code === 403) {
      setUsers([]);
      setError(reason);
    } else if (code === 404) {
      setUsers(previous => previous.filter(user => user._id !== id));
      toast.error(errors[404]);
    } else return false;
    setSelection(null);
    return true;
  }, []);

  function update(data) {
    setUsers(previous => previous.map(item => item._id === data._id ? data : item));
    if (data._id === ownId) updateCurrentUser(data);
  }
  function refresh() {
    setLoading(true);
    setError(null);
    setRevision(value => value + 1);
  }
  const filtered = useMemo(() => {
    const term = normalize(query.trim());
    return users.filter(user => (!role || user.role === role) &&
      (!status || (status === "active") === user.isActive) &&
      (!term || normalize(user.username + " " + user.email).includes(term)));
  }, [users, query, role, status]);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages);
  const start = (current - 1) * pageSize;
  const rows = filtered.slice(start, start + pageSize);
  const code = error?.response?.status;

  return <main className="ua-page">
    <header className="ua-heading">
      <div><small>QUẢN TRỊ LET’S HEAR</small><h1>Quản lý người dùng</h1></div>
      <button disabled={loading} onClick={refresh}><RefreshCw size={16} /> Làm mới</button>
    </header>
    {error ? (code === 401 || code === 403 ? <AccessNotice status={code} /> :
      <div className="ua-notice"><p role="alert">{getErrorMessage(error, "Không thể tải danh sách.")}</p><button onClick={refresh}>Thử lại</button></div>) :
      loading ? <p className="ua-notice" role="status">Đang tải người dùng…</p> : <>
      <div className="ua-summary">
        <span><Users size={18} />{users.length} tài khoản</span>
        <span><ShieldCheck size={18} />{users.filter(user => user.role === "admin").length} quản trị viên</span>
        <span><LockKeyhole size={16} />{users.filter(user => !user.isActive).length} bị khóa</span>
      </div>
      <section className="ua-list" aria-label="Danh sách người dùng">
        <div className="ua-tools">
          <label><Search size={17} /><input type="search" placeholder="Tìm tên hoặc email" aria-label="Tìm tên hoặc email" value={query}
            onChange={event => { setQuery(event.target.value); setPage(1); }} /></label>
          <select aria-label="Lọc vai trò" value={role} onChange={event => { setRole(event.target.value); setPage(1); }}>
            <option value="">Tất cả vai trò</option><option value="admin">Quản trị viên</option><option value="user">Người nghe</option>
          </select>
          <select aria-label="Lọc trạng thái" value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}>
            <option value="">Tất cả trạng thái</option><option value="active">Hoạt động</option><option value="locked">Bị khóa</option>
          </select>
        </div>
        {rows.length ? <>
          <table><thead><tr><th>Người dùng</th><th>Vai trò</th><th>Trạng thái</th><th>Ngày tạo</th><th>Thao tác</th></tr></thead>
            <tbody>{rows.map(user => {
              const self = user._id === ownId;
              const Icon = user.isActive ? LockKeyhole : LockKeyholeOpen;
              const label = (user.isActive ? "Khóa " : "Mở khóa ") + user.username;
              return <tr key={user._id}>
                <td><div className="ua-person"><Avatar user={user} /><div>
                  <strong>{user.username}<OnlineDot user={user} />{self && <em> (Bạn)</em>}</strong>
                  <small>{user.email} {user.isEmailVerified && <BadgeCheck size={14} aria-label="Email đã xác minh" />}</small>
                </div></div></td>
                <td>{roles[user.role]}</td>
                <td><span className="ua-status" data-active={user.isActive}>{user.isActive ? "Hoạt động" : "Bị khóa"}</span></td>
                <td>{displayDate(user.createdAt)}</td>
                <td><div className="ua-actions">
                  <button title="Chỉnh sửa" aria-label={"Chỉnh sửa " + user.username} onClick={() => setSelection({ row: user })}><Pencil size={17} /></button>
                  {!self && <button aria-label={label} title={label} onClick={() => setSelection({ row: user, statusOnly: true })}><Icon size={17} /></button>}
                </div></td>
              </tr>;
            })}</tbody>
          </table>
          <footer className="ua-pagination"><span aria-live="polite">{start + 1}–{start + rows.length} / {filtered.length} tài khoản</span>
            <button aria-label="Trang trước" disabled={current <= 1} onClick={() => setPage(current - 1)}><ChevronLeft size={18} /></button>
            <span>{current} / {pages}</span>
            <button aria-label="Trang sau" disabled={current >= pages} onClick={() => setPage(current + 1)}><ChevronRight size={18} /></button>
          </footer>
        </> : <div className="ua-notice"><p role="status">{users.length ? "Không có tài khoản phù hợp." : "Chưa có tài khoản."}</p>
          {!!users.length && <button onClick={() => { setQuery(""); setRole(""); setStatus(""); setPage(1); }}>Xóa bộ lọc</button>}
        </div>}
      </section>
    </>}
    {selection && <UserDialog selection={selection} users={users} ownId={ownId} onUpdate={update}
      onFailure={onFailure} onClose={() => setSelection(null)} />}
  </main>;
}

export default function UserAdminPage() {
  const { currentUser, isLoading } = useAuth();
  if (isLoading) return <main className="ua-page" role="status">Đang kiểm tra tài khoản…</main>;
  const id = currentUser?._id ?? currentUser?.id;
  if (!id || currentUser.role !== "admin") return <main className="ua-page"><AccessNotice status={currentUser ? 403 : 401} /></main>;
  return <UserManager key={id} ownId={id} />;
}
