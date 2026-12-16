import { Link } from "react-router-dom";

export default function SongAlbum({ song, className = undefined }) {
  const name = song.albumDetails?.name ?? song.album;
  if (!name) return null;
  const id = song.albumDetails?._id ?? song.albumId;
  return id ? <Link className={className} to={`/albums/${encodeURIComponent(id)}`}>{name}</Link>
    : <span className={className}>{name}</span>;
}
