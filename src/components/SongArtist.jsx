import { Link } from "react-router-dom";
import ArtistAvatar from "./ArtistAvatar";

export default function SongArtist({ song, className }) {
  const name = song.artistDetails?.name ?? song.artist;
  if (!name) return null;

  const id = song.artistDetails?._id ?? song.artistId;
  const artist = <><ArtistAvatar name={name} avatar={song.artistDetails?.avatar} /><span>{name}</span></>;
  return id ? <Link className={className} to={`/artists/${encodeURIComponent(id)}`}>{artist}</Link>
    : <span className={className}>{artist}</span>;
}
