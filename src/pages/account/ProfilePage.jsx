import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import OnlineDot from "../../components/OnlineDot";
import { ArrowUpRight, BadgeCheck, Camera, Check, Heart, LoaderCircle, Mail, UserRound, X } from "lucide-react";
import AccountLayout from "./AccountLayout";
import FavoritesPrivacy from "./FavoritesPrivacy";
import useAuth from "../../contexts/useAuth";
import api from "../../services/api";
import userApi from "../../services/userApi";
import songApi from "../../services/songApi";
import { getMediaUrl } from "../../utils/mediaUrl";
import { getErrorMessage } from "../../utils/errorHandler";
import ProfileEmail from "./ProfileEmail";

const formats = ["image/jpeg", "image/png", "image/webp", "image/gif"];

function FavoritesLink() {
  const [total, setTotal] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    songApi.getMyFavorites({ page: 1, limit: 1 }, { signal: controller.signal })
      .then(result => setTotal(result.pagination?.total)).catch(() => {});
    return () => controller.abort();
  }, []);
  return <Link className="space-favorites" to="/favorites">
    <Heart size={17} />{Number.isFinite(total) ? total.toLocaleString("vi-VN") + " " : ""}Bài hát yêu thích <ArrowUpRight size={16} />
  </Link>;
}

function Identity({ user }) {
  const { updateCurrentUser } = useAuth();
  const input = useRef(null);
  const [selection, setSelection] = useState(null);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const source = selection?.url || getMediaUrl(user.avatar);
  useEffect(() => () => {
    if (selection) URL.revokeObjectURL(selection.url);
  }, [selection]);

  function choose(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setSaved(false);
    setSelection(null);
    if (!formats.includes(file.type)) return setError("Chỉ chấp nhận ảnh JPG, PNG, WEBP hoặc GIF.");
    if (file.size > 5 * 1024 ** 2) return setError("Ảnh đại diện không được vượt quá 5 MB.");
    if (!file.size) return setError("Tệp ảnh trống. Hãy chọn ảnh khác.");
    setError("");
    setSelection({ file, url: URL.createObjectURL(file) });
  }

  async function save() {
    if (!selection || saving) return;
    setSaving(true);
    setProgress(null);
    setError("");
    try {
      const response = await userApi.updateAvatar(user._id, selection.file, setProgress);
      const updated = response?.data ?? response;
      if (updated?._id !== user._id || !updated.avatar) throw new Error("Chưa nhận được ảnh đại diện mới.");
      updateCurrentUser({ avatar: updated.avatar });
      setSelection(null);
      setSaved(true);
    } catch (reason) {
      const message = getErrorMessage(reason, "Không thể cập nhật ảnh. Vui lòng thử lại.");
      setError(message.includes("ENOENT") ? "Máy chủ chưa thể lưu ảnh. Vui lòng thử lại sau." : message);
    } finally {
      setSaving(false);
    }
  }

  return <section className="space-identity" aria-label="Ảnh đại diện và tài khoản">
    <button type="button" className="space-avatar" title="Thay đổi ảnh đại diện" aria-label="Thay đổi ảnh đại diện" disabled={saving} onClick={() => input.current.click()}>
      <span>{user.username?.trim().charAt(0).toUpperCase() || "U"}
        {source && <img key={source} alt="" src={source} onError={e => {
          e.currentTarget.hidden = true;
          if (selection) {
            setSelection(null);
            setError("Không đọc được tệp ảnh. Hãy chọn ảnh khác.");
          }
        }} />}
        <i><Camera size={25} /></i>
      </span>
    </button>
    <input hidden ref={input} type="file" accept={formats.join(",")} onChange={choose} aria-label="Tải ảnh đại diện lên" disabled={saving} />
    <div className="space-name">
      <h2 title={user.username}>{user.username}<OnlineDot user={user} /></h2>
      <p>{user.role === "admin" ? "Quản trị viên" : "Người nghe"}
        {user.isEmailVerified && <span><BadgeCheck size={15} /> Email đã xác minh</span>}
      </p>
    </div>
    <div className="space-upload" aria-busy={saving}>
      {selection ? <>
        <button className="space-soft" disabled={saving} onClick={() => { setSelection(null); setError(""); }}><X size={16} /> Bỏ chọn</button>
        <button className="space-primary" disabled={saving} onClick={save}>
          {saving ? <><LoaderCircle className="space-spin" size={17} />{progress >= 100 ? "Đang lưu…" : "Đang tải…"}</> : <><Check size={17} /> Lưu ảnh</>}
        </button>
        {saving && <progress max="100" value={progress ?? undefined} aria-label="Tiến trình tải ảnh" />}
      </> : <>
        <button className="space-soft" onClick={() => input.current.click()}><Camera size={17} /> Đổi ảnh đại diện</button>
        <small>JPG, PNG, WEBP hoặc GIF · Tối đa 5 MB</small>
      </>}
    </div>
    {saved && <p className="space-feedback" role="status"><Check size={17} /> Đã lưu ảnh đại diện.</p>}
    {error && <p className="space-feedback" role="alert">{error}</p>}
  </section>;
}

function ListeningPrivacy({ user }) {
  const { updateCurrentUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function toggle(event) {
    setBusy(true);
    setFailed(false);
    try {
      const { data } = await api.patch("/me/listening-privacy", { shareListening: event.target.checked });
      updateCurrentUser(data.data);
    } catch { setFailed(true); }
    finally { setBusy(false); }
  }
  return <div>
    <label><input type="checkbox" checked={!!user.shareListening} disabled={busy} onChange={toggle} />
      {" "}Cho người dùng khác xem bài tôi đang nghe</label>
    {failed && <p role="alert">Không thể lưu lựa chọn. Hãy thử lại.</p>}
  </div>;
}

function PersonalInfo({ user }) {
  const [expanded, setExpanded] = useState(false);
  const name = useRef(null);
  const [clipped, setClipped] = useState(false);
  useLayoutEffect(() => {
    const node = name.current;
    const observer = new ResizeObserver(() => {
      if (!expanded) setClipped(node.scrollWidth > node.clientWidth);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [expanded]);
  return <>
    <h2>Hồ sơ cá nhân</h2>
    <dl className="space-rows">
      <div><dt><UserRound size={20} />Tên người dùng</dt>
        <dd><span ref={name} className={expanded ? "" : "space-truncate"}>{user.username}</span>
          {clipped && <button className="space-link" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? "Thu gọn" : "Xem đầy đủ"}</button>}
          <small>Tên người dùng không thể thay đổi.</small>
        </dd>
      </div>
      <div><dt><Mail size={20} />Địa chỉ email</dt>
        <dd>{user.email}
          {typeof user.isEmailVerified === "boolean" && <small>{user.isEmailVerified ? "Đã xác minh" : "Chưa xác minh"}</small>}
        </dd>
        <dd><Link className="space-link" to="/profile?tab=email">Thay đổi email <ArrowUpRight size={16} /></Link></dd>
      </div>
    </dl>
    <ListeningPrivacy user={user} />
    <FavoritesPrivacy />
    <FavoritesLink />
  </>;
}

export default function ProfilePage() {
  const { currentUser } = useAuth();
  const [params] = useSearchParams();
  const email = params.get("tab") === "email";
  return <AccountLayout key={currentUser._id} active={email ? "email" : "profile"} identity={<Identity user={currentUser} />}>
    {!email && <section className="space-view"><PersonalInfo user={currentUser} /></section>}
    <div hidden={!email}><ProfileEmail user={currentUser} /></div>
  </AccountLayout>;
}
