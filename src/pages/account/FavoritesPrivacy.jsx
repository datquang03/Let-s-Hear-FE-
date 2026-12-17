import { useState } from "react";
import { toast } from "sonner";
import useAuth from "../../contexts/useAuth";
import userApi from "../../services/userApi";

export default function FavoritesPrivacy() {
  const { currentUser, updateCurrentUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const enabled = currentUser?.shareFavorites === true;
  async function change(event) {
    setBusy(true);
    try {
      const { data } = await userApi.setFavoritesPrivacy(event.target.checked);
      updateCurrentUser(data);
      toast.success(data.shareFavorites ? "Đã chia sẻ nhạc yêu thích trên hồ sơ" : "Đã ẩn nhạc yêu thích");
    } catch { toast.error("Không thể lưu quyền chia sẻ. Hãy thử lại."); }
    finally { setBusy(false); }
  }
  async function copy() {
    const url = window.location.origin + "/profile/" + currentUser._id + "?tab=favorites";
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Đã sao chép liên kết nhạc yêu thích");
    } catch { window.prompt("Sao chép liên kết nhạc yêu thích", url); }
  }
  return <div style={{ marginBlock: 16 }}>
    <label style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <input type="checkbox" checked={enabled} onChange={change} disabled={busy}/>
      <strong>Chia sẻ danh sách yêu thích</strong>
    </label>
    <p style={{ fontSize: ".9rem", marginBlock: 6 }}>Khi bật, mọi thành viên đã đăng nhập có thể xem và phát các bài bạn thích trên hồ sơ.</p>
    {enabled && <button type="button" className="space-link" disabled={busy} onClick={copy}>Sao chép liên kết danh sách</button>}
  </div>;
}
