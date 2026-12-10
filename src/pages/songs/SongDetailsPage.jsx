import { useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  AudioLines,
  Disc3,
  Headphones,
  Search,
} from "lucide-react";
import {
  MusicSeek,
  MusicTransport,
  MusicVolume,
} from "../../components/MusicControls";
import { formatPlaybackTime } from "../../utils/formatPlaybackTime";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";
import useAuth from "../../contexts/useAuth";
import SongCard from "../../components/SongCard";
import songApi from "../../services/songApi";
import { getMediaUrl } from "../../utils/mediaUrl";
import useSongRequest from "./useSongRequest";
import "./song-pages.css";
import "./song-detail.css";

const formatListens = new Intl.NumberFormat("vi-VN");
const formatDate = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "long",
  timeZone: "UTC",
});
const wave = [
  24, 34, 49, 32, 70, 41, 58, 83, 63, 39, 91, 72, 37, 53, 76, 98, 67, 45, 70,
  57, 31, 65, 84, 49, 74, 89, 53, 41, 68, 45, 57, 36, 56, 28, 46, 31,
];

function RelatedSongs({ song }) {
  const { _id, genre } = song;
  const request = useCallback(
    (signal) => songApi.getSongsByGenre(genre, { limit: 12 }, { signal }),
    [genre],
  );
  const { status, response, message, retry } = useSongRequest(request);
  const related =
    response?.data.filter((item) => item._id !== _id).slice(0, 6) ?? [];

  return (
    <section className="song-related" aria-labelledby="song-related-heading">
      <header className="song-related__heading">
        <div>
          <h2 id="song-related-heading">Cùng thể loại</h2>
          <p>Khám phá thêm giai điệu {genre}.</p>
        </div>
        <Link
          className="song-related__search"
          to={`/search?${new URLSearchParams({ genre })}`}
        >
          <Search size={17} aria-hidden="true" /> Tìm {genre}{" "}
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </header>
      {status === "loading" && (
        <p className="song-related__notice" role="status">
          Đang tải bài hát gợi ý…
        </p>
      )}
      {(status === "error" || status === "missing") && (
        <div className="song-related__notice">
          <p role="alert">{message}</p>
          <button type="button" onClick={retry}>
            Thử lại
          </button>
        </div>
      )}
      {status === "ready" &&
        (related.length ? (
          <div className="song-page__grid song-related__grid">
            {related.map((item) => (
              <SongCard key={item._id} song={item} />
            ))}
          </div>
        ) : (
          <p className="song-related__notice">
            Hiện chưa có bài hát khác cùng thể loại.
          </p>
        ))}
    </section>
  );
}

function PersonalListens({ songId, live }) {
  const request = useCallback(
    (signal) => songApi.getSongListenStats(songId, { signal }),
    [songId],
  );
  const { response } = useSongRequest(request);
  const count = live?.userListens ?? response?.data.userListens;
  return Number.isFinite(count) ? (
    <p className="song-detail__listens">
      Lượt nghe của bạn: {formatListens.format(count)}
    </p>
  ) : null;
}

function SongPlayer({ song }) {
  const player = useMusicPlayer();
  const { currentUser } = useAuth();
  const live = player.listenStats[song._id];
  const totalListens = live?.totalListens ?? song.totalListens;
  const active = player.song?._id === song._id;
  const position = active ? player.position : 0;
  const length = active ? player.duration : 0;

  const cover = getMediaUrl(song.coverImage);
  const audio = getMediaUrl(song.audioFile);
  const releaseDate = song.releaseDate ? new Date(song.releaseDate) : null;
  const metadata = [
    ["Album", song.album],
    ["Thể loại", song.genre],
    ["Thời lượng", song.duration],
    [
      "Ngày phát hành",
      releaseDate && Number.isFinite(releaseDate.getTime())
        ? formatDate.format(releaseDate)
        : null,
    ],
  ].filter(([, value]) => value);

  return (
    <article className="song-detail" data-playing={active && player.playing}>
      <div className="song-detail__stage" aria-hidden="true">
        <div className="song-detail__orbit" />
        <div className="song-detail__vinyl">
          <Disc3 size={46} strokeWidth={1.45} />
        </div>
        <div className="song-detail__art">
          <Disc3 size={92} strokeWidth={1} />
          {cover && (
            <img
              src={cover}
              alt=""
              onError={(event) => {
                event.currentTarget.hidden = true;
              }}
            />
          )}
        </div>
        <span className="song-detail__stage-note">
          <AudioLines size={23} />
        </span>
      </div>
      <div className="song-detail__body">
        <header>
          {song.genre && (
            <span className="song-detail__genre">
              <AudioLines size={15} aria-hidden="true" /> {song.genre}
            </span>
          )}
          <h1>{song.title}</h1>
          <p className="song-detail__artist">{song.artist}</p>
        </header>
        {Number.isFinite(totalListens) && (
          <p className="song-detail__listens">
            <Headphones size={17} aria-hidden="true" />{" "}
            {formatListens.format(totalListens)} lượt nghe
          </p>
        )}
        {currentUser && (
          <PersonalListens
            key={currentUser._id ?? currentUser.id}
            songId={song._id}
            live={live}
          />
        )}
        {audio ? (
          <div className="song-detail__console">
            <div className="song-detail__controls">
              <MusicTransport
                active={active}
                onPlay={active ? player.toggle : () => player.playSong(song)}
                onSkip={player.skip}
              />
              <MusicVolume />
            </div>
            <div className="song-detail__scrub">
              <div className="song-detail__wave" aria-hidden="true">
                {wave.map((height, index) => (
                  <i
                    key={index}
                    className={
                      length > 0 && index / wave.length < position / length
                        ? "is-elapsed"
                        : undefined
                    }
                    style={{
                      "--wave-height": `${height}%`,
                      "--wave-delay": `${(index % 7) * -0.11}s`,
                    }}
                  />
                ))}
              </div>
              <MusicSeek active={active} />
              <div className="song-detail__times">
                <span>{formatPlaybackTime(position)}</span>
                <span>
                  {length ? formatPlaybackTime(length) : song.duration}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <p className="song-detail__listens">Bài hát chưa có tệp âm thanh.</p>
        )}
        {metadata.length > 0 && (
          <dl className="song-detail__metadata">
            {metadata.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </article>
  );
}

function SongDetails({ songId }) {
  const request = useCallback(
    (signal) => songApi.getSongById(songId, { signal }),
    [songId],
  );
  const { status, response, message, retry } = useSongRequest(request);
  if (status === "loading")
    return (
      <p className="song-page__notice" role="status">
        Đang tải bài hát…
      </p>
    );
  if (status !== "ready")
    return (
      <div className="song-page__notice">
        <h1>
          {status === "missing"
            ? "Không tìm thấy bài hát"
            : "Không thể tải bài hát"}
        </h1>
        <p role="alert">{message}</p>
        {status === "error" && (
          <button className="song-page__button" type="button" onClick={retry}>
            Thử lại
          </button>
        )}
      </div>
    );

  const song = response.data;

  return (
    <>
      <SongPlayer song={song} />
      {song.genre?.trim() && <RelatedSongs song={song} />}
    </>
  );
}

export default function SongDetailsPage() {
  const { songId } = useParams();
  return (
    <main className="song-page song-detail-page">
      <Link className="song-page__back" to="/songs">
        <ArrowLeft size={18} aria-hidden="true" /> Thư viện bài hát
      </Link>
      <SongDetails key={songId} songId={songId} />
    </main>
  );
}
