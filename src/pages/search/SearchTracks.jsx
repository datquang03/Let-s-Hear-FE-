import { Link } from "react-router-dom";
import { ArrowUpRight, AudioLines, Pause, Play } from "lucide-react";
import AlbumCover from "../../components/AlbumCover";
import FavoriteSongButton from "../../components/FavoriteSongButton";
import SongAlbum from "../../components/SongAlbum";
import SongArtist from "../../components/SongArtist";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import { getMediaUrl } from "../../utils/mediaUrl";
import { songUrl } from "./searchData";

export default function SearchTracks({ songs, view = "grid", offset = 0, busy = false, spotlight = false }) {
  const player = useMusicPlayer();
  return <div className="find-tracks" data-view={view} data-spotlight={spotlight}
    style={{ "--find-size": Math.max(1, Math.min(songs.length, 5)) }} aria-label="Danh sách bài hát">
    {songs.map((song, index) => {
      const current = player.song?._id === song._id;
      const playing = current && player.playing;
      const url = songUrl(song._id);
      const cover = spotlight ? getMediaUrl(song.coverImage) : null;
      const label = playing ? `Tạm dừng ${song.title}` : `Phát ${song.title}`;
      const play = () => { if (current && player.playing) player.toggle(); else player.playCollection(songs, song._id, { type: "SEARCH", name: "Kết quả tìm kiếm" }); };
      return <article className="find-track" key={song._id} data-playing={playing} data-flip-id={`result-${song._id}`} data-find-motion>
        {cover && <img className="find-track__ambient" src={cover} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
        <div className="find-track__index">
          {song.audioFile ? <button type="button" onClick={play} aria-label={label} disabled={busy}>
            {playing ? <span className="find-track__meter" aria-hidden="true"><i /><i /><i /></span> : <span className="find-track__number">{offset + index + 1}</span>}
            {playing ? <Pause className="find-track__index-icon" size={15} fill="currentColor" aria-hidden="true" />
              : <Play className="find-track__index-icon" size={15} fill="currentColor" aria-hidden="true" />}
          </button> : <span>{offset + index + 1}</span>}
        </div>
        <Link to={url} className="find-track__art" aria-label={`Mở ${song.title}`} data-flip-id={`art-${song._id}`}>
          <AlbumCover coverImage={song.coverImage} />
        </Link>
        <div className="find-track__identity" data-flip-id={`info-${song._id}`}>
          <h3><Link to={url}>{song.title}</Link></h3>
          <SongArtist song={song} className="find-track__artist" />
        </div>
        <div className="find-track__context"><SongAlbum song={song} />{song.genre && <span>{song.genre}</span>}{spotlight && song.duration && <span>{song.duration}</span>}</div>
        {!spotlight && <span className="find-track__duration">{song.duration}</span>}
        <div className="find-track__actions" data-flip-id={`actions-${song._id}`}>
          {playing && spotlight && <span className="find-track__playing"><AudioLines size={14} /> Đang phát</span>}
          <FavoriteSongButton song={song} />
          {song.audioFile && <button type="button" className="find-track__play" onClick={play} aria-label={label} disabled={busy}>
            {playing ? <Pause size={18} fill="currentColor" aria-hidden="true" /> : <Play size={18} fill="currentColor" aria-hidden="true" />}
            {spotlight && <span>{playing ? "Tạm dừng" : "Phát bài hát"}</span>}
          </button>}
          {spotlight && <Link className="find-text-link" to={url}>Phòng nghe <ArrowUpRight size={16} aria-hidden="true" /></Link>}
        </div>
      </article>;
    })}
  </div>;
}
