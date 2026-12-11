import { useCallback } from "react";
import { Heart } from "lucide-react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import SongCard from "../../components/SongCard";
import CardCarousel from "../../components/CardCarousel";
import useAuth from "../../contexts/useAuth";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import songApi from "../../services/songApi";
import useSongRequest from "../songs/useSongRequest";
import AccountPageLayout from "./AccountPageLayout";
import "./favorites-page.css";

const PAGE_SIZE = 20;

function FavoriteList({ page }) {
  const { favoriteChanges } = useMusicPlayer();
  const request = useCallback((signal) => songApi.getMyFavorites({ page, limit: PAGE_SIZE }, { signal }), [page]);
  const { status, response, message, retry } = useSongRequest(request, favoriteChanges);

  if (status === "loading") return <p role="status">Đang tải nhạc đã thích...</p>;
  if (status !== "ready") return (
    <div className="favorites-page__notice"><p role="alert">{message}</p><button type="button" onClick={retry}>Thử lại</button></div>
  );

  const { data, pagination: { pages } } = response;
  const songs = data.filter((song) => favoriteChanges.get(song._id) !== false);

  return (
    <>
      {songs.length ? (
        <CardCarousel label="Nhạc đã thích">
          {songs.map((song) => <SongCard key={song._id} song={song} alreadySaved />)}
        </CardCarousel>
      ) : (
        <div className="favorites-page__notice">
          <p>{page > 1 ? "Trang này chưa có bài hát." : "Bạn chưa có bài hát nào trong danh sách yêu thích."}</p>
          {page > 1 ? <Link to="/favorites">Về trang đầu</Link> : <Link to="/songs">Khám phá bài hát</Link>}
        </div>
      )}
      {pages > 1 && page <= pages && (
        <nav className="favorites-page__pagination" aria-label="Phân trang nhạc đã thích">
          {page > 1 && <Link to={page === 2 ? "/favorites" : `?page=${page - 1}`}>Trang trước</Link>}
          <span>Trang {page} / {pages}</span>
          {page < pages && <Link to={`?page=${page + 1}`}>Trang sau</Link>}
        </nav>
      )}
    </>
  );
}

export default function FavoritesPage() {
  const { currentUser, isLoading } = useAuth();
  const [params] = useSearchParams();
  const requestedPage = Number(params.get("page"));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  if (!isLoading && !currentUser) return <Navigate to="/login" replace state={{ from: "/favorites" }} />;

  return (
    <AccountPageLayout icon={Heart} eyebrow="THƯ VIỆN CỦA BẠN" title="Nhạc đã thích" description="Những bài hát bạn đã lưu.">
      {isLoading ? <p role="status">Đang tải tài khoản...</p> : <FavoriteList key={`${currentUser._id ?? currentUser.id}:${page}`} page={page} />}
    </AccountPageLayout>
  );
}
