import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import OnlineDot from "../../components/OnlineDot";
import useAuth from "../../contexts/useAuth";
import { nowPlaying } from "../../services/songApi";
import userApi from "../../services/userApi";
import { getMediaUrl } from "../../utils/mediaUrl";
import "./member-profile.css";

const errors = {
  400: "Mã người dùng không hợp lệ.",
  401: "Bạn cần đăng nhập để xem hồ sơ này.",
  404: "Không tìm thấy hồ sơ này.",
};

function Listening({ userId }) {
  const [track, setTrack] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    let timer;
    async function refresh() {
      try {
        const { data } = await nowPlaying(userId, controller.signal);
        if (!controller.signal.aborted) setTrack(data?.song ?? null);
      } catch {
        if (!controller.signal.aborted) setTrack(null);
      }
      if (!controller.signal.aborted) timer = setTimeout(refresh, 30000);
    }
    refresh();
    return () => { clearTimeout(timer); controller.abort(); };
  }, [userId]);
  return track && <p>Đang nghe <Link to={"/songs/" + track._id}>{track.title} · {track.artist}</Link></p>;
}

function Member({ userId }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const { data } = await userApi.get(userId, signal);
        if (!signal.aborted) setResult({ user: data });
      } catch (err) {
        if (!signal.aborted) setResult({ status: err.response?.status });
      }
    }
    load();
    return () => controller.abort();
  }, [userId, attempt]);

  if (!result) return <p role="status">Đang tải hồ sơ…</p>;
  const { user, status } = result;
  if (!user) return <>
    <p role="alert">{errors[status] ?? "Không thể tải hồ sơ."}</p>
    {status === 401 && <Link to="/login" state={{ from: "/profile/" + userId }}>Đăng nhập</Link>}
    {!errors[status] && <button onClick={() => { setResult(null); setAttempt(n => n + 1); }}>Thử lại</button>}
  </>;

  const avatar = getMediaUrl(user.avatar);
  return <>
    <div className="member-portrait">
      {user.username?.charAt(0).toUpperCase()}
      {avatar && <img src={avatar} alt="" onError={event => { event.currentTarget.hidden = true; }} />}
    </div>
    <h1>{user.username}<OnlineDot user={user} /></h1>
    <p>{user.role === "admin" ? "Quản trị viên" : "Người nghe"}</p>
    <Listening userId={userId} />
    <Link to={"/library?member=" + encodeURIComponent(userId)}>Playlist công khai</Link>
    {user.createdAt && <p>Tham gia ngày <time dateTime={user.createdAt}>{new Date(user.createdAt).toLocaleDateString("vi-VN")}</time></p>}
  </>;
}

export default function MemberProfilePage() {
  const { userId } = useParams();
  const { currentUser, isLoading } = useAuth();
  const viewer = currentUser?._id ?? currentUser?.id;
  if (viewer === userId) return <Navigate replace to="/profile" />;
  return <main className="member-profile">
    <section aria-label="Hồ sơ thành viên">
      {isLoading ? <p role="status">Đang tải tài khoản…</p> :
        <Member key={viewer + ":" + userId} userId={userId} />}
      <Link to="/songs">Thư viện bài hát</Link>
    </section>
  </main>;
}
