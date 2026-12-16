import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import ArtistAvatar from "../../components/ArtistAvatar";
import SongCard from "../../components/SongCard";
import songApi from "../../services/songApi";
import { useCollection } from "./useSongRequest";

export function ArtistSpotlight({ song, collection }) {
  const artist = song.artistDetails;
  const name = artist?.name ?? song.artist;
  const id = artist?._id ?? song.artistId;
  if (!name) return null;
  const bio = artist?.bio || artist?.biography;
  const total = collection.response?.pagination?.total;
  const tracks = collection.response?.data?.filter(item => item._id !== song._id).slice(0, 2);
  return <section className="inside-card inside-artist">
    <p className="inside-label">Artist spotlight</p>
    {id ? <Link className="inside-portrait" to={"/artists/" + encodeURIComponent(id)}>
      <ArtistAvatar name={name} avatar={artist?.avatar} /><h2>{name}</h2>
    </Link> : <><ArtistAvatar name={name} avatar={artist?.avatar} /><h2>{name}</h2></>}
    {Number.isFinite(total) && <small>{total} bài hát</small>}
    {bio && <p>{bio}</p>}
    {id && <Link className="inside-artist-link" to={"/artists/" + encodeURIComponent(id)}>Xem nghệ sĩ <ArrowUpRight size={18} /></Link>}
    {tracks?.map(track => <Link key={track._id} to={"/songs/" + encodeURIComponent(track._id)}>{track.title}</Link>)}
  </section>;
}

function Shelf({ title, songs, collection }) {
  if (collection.status === "loading") return <div className="inside-skeleton" aria-label={"Đang tải " + title} role="status" />;
  if (collection.status === "error") return <button onClick={collection.retry}>Thử tải lại · {title}</button>;
  if (!songs?.length) return null;
  return <section className="inside-shelf">
    <h2>{title}</h2>
    <div>{songs.slice(0, 5).map(item => <SongCard song={item} key={item._id} />)}</div>
  </section>;
}

export function Discovery({ song, artist, genre }) {
  const album = useCollection(songApi.getSongsByAlbum, song.albumDetails?._id ?? song.albumId ?? song.albumDetails?.name ?? song.album);
  const used = new Set([song._id]);
  function unique(collection) {
    const tracks = collection.response?.data?.filter(item => !used.has(item._id)).slice(0, 5);
    tracks?.forEach(track => used.add(track._id));
    return tracks;
  }
  const byArtist = unique(artist);
  const byAlbum = unique(album);
  const related = genre.response?.data?.filter(item => item._id !== song._id).slice(0, 5).filter(item => !used.has(item._id));
  return <div id="song-discovery">
    <Shelf title={"Thêm từ " + (song.artistDetails?.name ?? song.artist)} songs={byArtist} collection={artist} />
    <Shelf title="Cùng album" songs={byAlbum} collection={album} />
    <Shelf title="Có thể bạn cũng thích" songs={related} collection={genre} />
    <Link className="inside-library" to={song.genre ? "/search?" + new URLSearchParams({ genre: song.genre }) : "/songs"}>
      Khám phá {song.genre || "thư viện âm nhạc"} <ArrowUpRight size={18} />
    </Link>
  </div>;
}

export function AboutSong({ text }) {
  const [expanded, setExpanded] = useState(false);
  if (!text?.trim()) return null;
  const long = text.length > 420 || text.split("\n").length > 6;
  return <section className="inside-card inside-about">
    <h2>Về bài hát</h2>
    <div data-collapsed={long && !expanded}><p>{text}</p></div>
    {long && <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? "Thu gọn" : "Đọc tiếp"}</button>}
  </section>;
}
