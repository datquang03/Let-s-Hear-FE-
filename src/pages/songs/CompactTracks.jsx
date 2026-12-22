import { Link } from "react-router-dom";
import { Pause, Play } from "lucide-react";
import AlbumCover from "../../components/AlbumCover";
import FavoriteSongButton from "../../components/FavoriteSongButton";
import SongArtist from "../../components/SongArtist";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";

export default function CompactTracks({ songs, label, collection = false }) {
  const player = useMusicPlayer();
  return <ol className="song-catalog__tracks song-catalog__tracks--compact" aria-label={label}>
    {songs.map((song, index) => {
      const active = player.song?._id === song._id;
      const playing = active && player.playing;
      return <li key={song._id} data-playing={playing} style={{ "--row": index }}>
        <span className="song-catalog__track-index">{playing ? <span className="pulse-bars" aria-label="Đang phát"><i/><i/><i/><i/></span> : index + 1}</span>
        <AlbumCover coverImage={song.coverImage} />
        <div className="song-catalog__track-name"><Link to={`/songs/${encodeURIComponent(song._id)}`}>{song.title}</Link><SongArtist song={song} /></div>
        <span className="song-catalog__track-time">{song.duration}</span>
        <FavoriteSongButton song={song} />
        {song.audioFile && <button type="button" className="song-catalog__track-play" aria-label={`${playing ? "Tạm dừng" : "Phát"} ${song.title}`} onClick={() => active ? player.toggle() : collection ? player.playCollection(songs, song._id, { type: "ARTIST", id: song.artistDetails?._id ?? song.artistId, name: song.artistDetails?.name ?? song.artist }) : player.playSong(song)}>{playing ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}</button>}
      </li>;
    })}
  </ol>;
}
