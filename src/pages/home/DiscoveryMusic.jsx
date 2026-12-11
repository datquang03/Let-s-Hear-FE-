import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, AudioLines, Pause, Play } from "lucide-react";
import CardCarousel from "../../components/CardCarousel";
import AlbumCover from "../../components/AlbumCover";
import FavoriteSongButton from "../../components/FavoriteSongButton";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import { getMediaUrl } from "../../utils/mediaUrl";

const songLink = (song) => `/songs/${encodeURIComponent(song._id)}`;
const artist = (song) => song.artistDetails?.name ?? song.artist;
const bars = [22, 36, 29, 58, 76, 35, 53, 89, 55, 34, 67, 84, 52, 28, 64, 96, 59, 44];

function PlayControl({ song, player, className = "" }) {
  const active = player.playing && player.song?._id === song._id;
  const Icon = active ? Pause : Play;
  if (!song.audioFile) return null;
  return <button className={`discovery-play ${className}`} type="button"
    aria-label={`${active ? "Tạm dừng" : "Phát"} ${song.title}`}
    onClick={() => player.song?._id === song._id ? player.toggle() : player.playSong(song)}>
    <Icon size={18} fill="currentColor" aria-hidden="true" />
  </button>;
}

export function DiscoveryTrackSlider({ songs, label }) {
  const player = useMusicPlayer();
  return <CardCarousel className="discovery-track-slider" label={label} progress>
    {songs.map((song) => {
      const active = player.song?._id === song._id;
      return <article key={song._id} className="discovery-track" data-current={active} data-playing={active && player.playing}>
        <div className="discovery-track-art">
          <AlbumCover coverImage={song.coverImage} />
          <div className="discovery-heart"><FavoriteSongButton song={song} /></div>
          <PlayControl player={player} song={song} />
          {active && <span className="discovery-equalizer" aria-label={player.playing ? "Đang phát" : "Đang tạm dừng"}><i /><i /><i /><i /></span>}
        </div>
        <Link to={songLink(song)}>{song.title}</Link>
        <p>{artist(song)}</p>
      </article>;
    })}
  </CardCarousel>;
}

export function MusicSpotlight({ songs }) {
  const [selected, setSelected] = useState(null);
  const player = useMusicPlayer();
  const list = songs.slice(0, 5);
  const song = list.find((item) => item._id === selected) ?? list[0];
  if (!song) return null;
  const cover = getMediaUrl(song.coverImage);
  const album = song.albumDetails?._id ?? song.albumId;
  return (
    <div className="discovery-spotlight">
      <div className="discovery-spotlight-bg" aria-hidden="true">
        {cover && <img key={cover} src={cover} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
      </div>
      <div className="discovery-spotlight-copy" key={song._id}>
        <span className="discovery-kicker"><AudioLines size={16} aria-hidden="true" /> Bản nhạc nổi bật</span>
        <h3><Link to={songLink(song)}>{song.title}</Link></h3>
        <p>{[artist(song), song.genre].filter(Boolean).join(" · ")}</p>
        <div className="discovery-actions">
          <PlayControl player={player} song={song} />
          <FavoriteSongButton song={song} />
          {album && <Link className="lh-button lh-outline" to={`/albums/${encodeURIComponent(album)}`}>Xem album <ArrowUpRight size={15} aria-hidden="true" /></Link>}
        </div>
        <div className="discovery-wave" data-playing={player.song?._id === song._id && player.playing} aria-hidden="true">
          {bars.map((height, index) => <i key={index} style={{ "--bar-height": `${height}%`, "--bar-delay": `${index * -37}ms` }} />)}
        </div>
      </div>
      <div key={`cover:${song._id}`} className="discovery-spotlight-art"><AlbumCover coverImage={song.coverImage} /></div>
      {list.length > 1 && <div className="discovery-spotlight-queue" role="group" aria-label="Chọn bài nổi bật">
        {list.map((item) => <button type="button" key={item._id} aria-pressed={song._id === item._id} onClick={() => setSelected(item._id)}>
          <AlbumCover coverImage={item.coverImage} /><span>{item.title}</span>
        </button>)}
      </div>}
    </div>
  );
}
