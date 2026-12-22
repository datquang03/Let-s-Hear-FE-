import { Link } from "react-router-dom";
import { Pause, Play } from "lucide-react";
import CardCarousel from "../../components/CardCarousel";
import AlbumCover from "../../components/AlbumCover";
import FavoriteSongButton from "../../components/FavoriteSongButton";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";

const songLink = (song) => `/songs/${encodeURIComponent(song._id)}`;
const artist = (song) => song.artistDetails?.name ?? song.artist;

export function PlayControl({ song, player, collection, className = "" }) {
  const active = player.playing && player.song?._id === song._id;
  const Icon = active ? Pause : Play;
  if (!song.audioFile) return null;
  return <button className={`discovery-play ${className}`} type="button"
    aria-label={`${active ? "Tạm dừng" : "Phát"} ${song.title}`}
    onClick={() => player.song?._id === song._id ? player.toggle() : collection ? player.playCollection(collection, song._id, { type: "RECOMMENDATION", name: "Nhạc gợi ý" }) : player.playSong(song)}>
    <Icon size={18} fill="currentColor" aria-hidden="true" />
  </button>;
}

export function DiscoveryTrackSlider({ songs, label, recommended }) {
  const player = useMusicPlayer();
  return <CardCarousel className="discovery-track-slider" label={label} progress>
    {songs.map((song) => {
      const active = player.song?._id === song._id;
      return <article key={song._id} className="discovery-track" data-current={active} data-playing={active && player.playing}>
        <div className="discovery-track-art">
          <AlbumCover coverImage={song.coverImage} />
          <div className="discovery-heart"><FavoriteSongButton song={song} /></div>
          <PlayControl collection={recommended && songs} player={player} song={song} />
          {active && <span className="discovery-equalizer" aria-label={player.playing ? "Đang phát" : "Đang tạm dừng"}><i /><i /><i /><i /></span>}
        </div>
        <Link to={songLink(song)}>{song.title}</Link>
        <p>{artist(song)}</p>
      </article>;
    })}
  </CardCarousel>;
}
