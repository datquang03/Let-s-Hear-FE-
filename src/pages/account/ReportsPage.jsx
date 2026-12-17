import { useCallback, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { toast } from "sonner";
import useAuth from "../../contexts/useAuth";
import { commentApi } from "../../services/songApi";
import { getErrorMessage } from "../../utils/errorHandler";
import useSongRequest from "../songs/useSongRequest";
import "./reports.css";

const dates = new Intl.DateTimeFormat("vi-VN", { dateStyle:"short", timeStyle:"short" });

function Reports() {
  const [resolved, setResolved] = useState(false);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const request = useCallback(signal => commentApi.reports({ resolved, page }, signal), [resolved,page]);
  const { response, pending, message, retry } = useSongRequest(request);
  async function act(task) {
    setBusy(true);
    try {
      await task();
      if (response.data.length === 1 && page > 1) setPage(page-1);
      else retry();
    } catch (error) { toast.error(getErrorMessage(error)); }
    finally { setBusy(false); }
  }
  return <main className="studio-reports">
    <h1>Quản lý báo cáo</h1>
    <div>{[false,true].map(value => <button key={String(value)} disabled={busy} aria-pressed={value === resolved}
      onClick={() => { setPage(1); setResolved(value); }}>{value ? "Đã xử lý" : "Chờ xử lý"}</button>)}</div>
    {pending ? <p role="status">Đang tải…</p> : message ? <p role="alert">{message} <button onClick={retry}>Thử lại</button></p> :
      !response.data.length ? <p>Không có báo cáo trong mục này.</p> :
      response.data.map(item => <article key={item._id}>
        <small>{item.reporter?.username || "Thành viên"} · {dates.format(new Date(item.createdAt))}</small>
        <h2>{item.reason}</h2>
        <blockquote>{item.comment?.content || "Bình luận đã bị xóa"}</blockquote>
        <div>
          <Link to={"/songs/" + item.song + "#song-comments"}>Xem bài hát ↗</Link>
          {item.comment && <button className="report-remove" disabled={busy} onClick={() => {
            if (window.confirm("Xóa bình luận và các phản hồi?")) act(() => commentApi.remove(item.song,item.comment._id));
          }}>Xóa bình luận</button>}
          <button disabled={busy} onClick={() => act(() => commentApi.resolve(item._id,!resolved))}>
            {resolved ? "Mở lại" : "Đánh dấu đã xử lý"}</button>
        </div>
      </article>)}
    {!pending && (page > 1 || response?.pagination.pages > 1) && <div>
      <button disabled={busy || page <= 1} onClick={() => setPage(page-1)}>Trước</button>{page}
      <button disabled={busy || !(page < response?.pagination.pages)} onClick={() => setPage(page+1)}>Sau</button>
    </div>}
  </main>;
}

export default function ReportsPage() {
  const { currentUser, isLoading } = useAuth();
  if (isLoading) return <p role="status">Đang kiểm tra tài khoản…</p>;
  if (currentUser?.role !== "admin") return <Navigate to={currentUser ? "/" : "/login"} replace/>;
  return <Reports key={currentUser._id ?? currentUser.id}/>;
}
