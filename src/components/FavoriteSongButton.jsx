import { useState } from "react";
import { Heart } from "lucide-react";
import { Link } from "react-router-dom";
import useAuth from "../contexts/useAuth";
import { useMusicPlayer } from "../contexts/musicPlayerContext";

export default function FavoriteSongButton({ song, onNavigate = undefined, alreadySaved = false }) {
  const { currentUser, isLoading } = useAuth();
  const { isFavorite, updateFavorite } = useMusicPlayer();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const saved = isFavorite(song._id, alreadySaved);
  const label = saved ? `Bỏ thích ${song.title}` : `Thêm ${song.title} vào nhạc đã thích`;

  if (!isLoading && !currentUser) return (
    <Link className="favorite-song-button" to="/login" onClick={onNavigate} aria-label="Đăng nhập để lưu bài hát" title="Đăng nhập để lưu bài hát">
      <Heart size={20} aria-hidden="true" />
    </Link>
  );

  async function toggleFavorite() {
    setPending(true);
    setError(false);
    try {
      await updateFavorite(song._id, !saved);
    } catch (reason) {
      if (reason.code !== "ERR_CANCELED") setError(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <span className="favorite-song-control">
      <button type="button" className="favorite-song-button" disabled={isLoading || pending} aria-busy={pending} aria-pressed={saved} aria-label={label} title={label} data-saved={saved} onClick={toggleFavorite}>
        <Heart size={20} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
      </button>
      {error && <span className="favorite-song-error" role="alert">Không thể cập nhật. Thử lại.</span>}
    </span>
  );
}
