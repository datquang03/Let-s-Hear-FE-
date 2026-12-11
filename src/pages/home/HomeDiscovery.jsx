import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import AlbumCover from "../../components/AlbumCover";
import ArtistAvatar from "../../components/ArtistAvatar";
import CardCarousel from "../../components/CardCarousel";
import albumApi from "../../services/albumApi";
import artistApi from "../../services/artistApi";
import { getMediaUrl } from "../../utils/mediaUrl";
import useSongRequest from "../songs/useSongRequest";
import SoundGallery from "./SoundGallery";
import HomeRecommendations from "./HomeRecommendations";
import SoundtrackOfLife from "./SoundtrackOfLife";
import "./home-discovery.css";

gsap.registerPlugin(useGSAP, ScrollTrigger);

function Header({ id, title, children }) {
  return <header className="discovery-shelf-heading"><h3 id={id}>{title}</h3>{children}</header>;
}

function Status({ result, empty }) {
  if (result.status === "loading") return <div className="discovery-skeleton" role="status"><span className="sr-only">Đang tải…</span><i /><i /><i /></div>;
  if (result.status !== "ready") return <div className="lh-track-state"><p role="alert">{result.message}</p><button className="lh-text-link" type="button" onClick={result.retry}>Thử lại</button></div>;
  return <p className="lh-track-state">{empty}</p>;
}

function AlbumShowcase() {
  const result = useSongRequest(albumApi.list);
  const records = result.response?.data ?? [];
  const [index, setIndex] = useState(0);
  const touch = useRef(null);
  const swipedAt = useRef(-Infinity);
  const current = Math.min(index, Math.max(0, records.length - 1));
  const artwork = getMediaUrl(records[current]?.coverImage);
  function shift(direction) { setIndex((current + direction + records.length) % records.length); }
  return <section id="discovery-albums" aria-labelledby="discovery-albums-title">
    <Header id="discovery-albums-title" title="Thế giới album">
      <Link className="lh-text-link" to="/albums">Tất cả album <ArrowUpRight size={15} aria-hidden="true" /></Link>
    </Header>
    {records.length ? <div className="discovery-coverflow" onKeyDown={(event) => {
      if (records.length < 2 || !["ArrowLeft","ArrowRight"].includes(event.key)) return;
      event.preventDefault(); shift(event.key === "ArrowLeft" ? -1 : 1);
    }}>
      <div className="discovery-album-stage" data-lenis-prevent-horizontal
        onTouchStart={(event) => { touch.current = event.touches.length === 1 ? event.touches[0] : null; }}
        onTouchCancel={() => { touch.current = null; }}
        onTouchEnd={(event) => {
          const start = touch.current;
          const end = event.changedTouches[0];
          touch.current = null;
          if (!start || !end || records.length < 2) return;
          const delta = start.clientX - end.clientX;
          if (Math.abs(delta) > 40 && Math.abs(delta) > Math.abs(start.clientY - end.clientY)) {
            swipedAt.current = performance.now();
            shift(Math.sign(delta));
          }
        }}>
        {artwork && <img key={artwork} className="discovery-album-backdrop" alt="" src={artwork} loading="lazy"
          onError={(event) => { event.currentTarget.hidden = true; }} />}
        {records.map((record, i) => {
          const direct = i - current;
          const wrapped = direct > records.length / 2 ? direct - records.length : direct < -records.length / 2 ? direct + records.length : direct;
          const style = { "--offset": wrapped, "--depth": Math.abs(wrapped), "--layer": 5 - Math.abs(wrapped) };
          function followsSwipe(event) {
            return event.detail > 0 && performance.now() - swipedAt.current < 350;
          }
          return i === current
            ? <Link className="discovery-album" key={record._id} to={`/albums/${encodeURIComponent(record._id)}`}
                aria-label={`Mở album ${record.name}`} style={style}
                onClick={(event) => { if (followsSwipe(event)) event.preventDefault(); }}>
                <span className="discovery-vinyl" aria-hidden="true" />
                <AlbumCover coverImage={record.coverImage} />
                <span className="discovery-album-open"><ArrowUpRight size={17} aria-hidden="true" /></span>
              </Link>
            : <button type="button" className="discovery-album" key={record._id} hidden={Math.abs(wrapped) > 2}
                aria-label={`Chọn album ${record.name}`} style={style}
                onClick={(event) => { if (!followsSwipe(event)) setIndex(i); }}>
                <AlbumCover coverImage={record.coverImage} />
              </button>;
        })}
      </div>
      <div className="discovery-album-caption">
        {records.length > 1 && <button type="button" onClick={() => shift(-1)} aria-label="Album trước"><ChevronLeft size={20} aria-hidden="true" /></button>}
        <div>
          <Link to={`/albums/${encodeURIComponent(records[current]._id)}`}>{records[current].name} <ArrowUpRight size={16} aria-hidden="true" /></Link>
          {records.length > 1 && <p aria-live="polite">{current + 1} / {records.length}</p>}
        </div>
        {records.length > 1 && <button type="button" onClick={() => shift(1)} aria-label="Album tiếp theo"><ChevronRight size={20} aria-hidden="true" /></button>}
      </div>
    </div> : <Status result={result} empty="Thư viện chưa có album." />}
  </section>;
}

function ArtistGallery({ songs }) {
  const result = useSongRequest(artistApi.list);
  const records = result.response?.data ?? [];
  return <section id="discovery-artists" aria-labelledby="discovery-artists-title">
    <Header id="discovery-artists-title" title="Khám phá nghệ sĩ" />
    {records.length ? <CardCarousel className="discovery-portraits" label="Nghệ sĩ" list progress>
      {records.map((record) => {
        const track = songs.find((song) => (song.artistDetails?._id ?? song.artistId) === record._id);
        return <li key={record._id}>
        <Link to={`/artists/${encodeURIComponent(record._id)}`} className="discovery-portrait">
          <ArtistAvatar name={record.name} avatar={record.avatar} />
          <span>{record.name}{track && <small>{track.title}</small>}</span><ArrowUpRight size={19} aria-hidden="true" />
        </Link>
      </li>;
      })}
    </CardCarousel> : <Status result={result} empty="Thư viện chưa có hồ sơ nghệ sĩ." />}
  </section>;
}

export default function HomeDiscovery({ songs, result, children }) {
  const scope = useRef(null);
  useGSAP(() => {
    const motion = gsap.matchMedia();
    motion.add("(prefers-reduced-motion: no-preference)", () => {
      for (const heading of scope.current.querySelectorAll(".discovery-shelf-heading")) {
        gsap.from(heading, { x: -12, opacity: .28, duration: .45, ease: "power2.out",
          scrollTrigger: { trigger: heading, start: "top 93%", once: true } });
      }
    }, scope);
    return () => motion.revert();
  }, { scope });
  return (
    <section ref={scope} className="lh-discovery" id="tracks" aria-labelledby="lh-discovery-heading">
      <SoundGallery songs={songs}><Status result={result} empty="Th? vi?n ch?a c? b?i h?t." /></SoundGallery>
      <div className="lh-shell discovery-editorial">
        <nav className="discovery-jumps" aria-label="Khám phá theo danh mục">
          <a href="#discovery-songs">Bài hát</a><a href="#discovery-albums">Album</a><a href="#discovery-artists">Nghệ sĩ</a><a href="#discovery-moments">Khoảnh khắc</a>
        </nav>
        <section id="discovery-songs" aria-labelledby="discovery-songs-title">
          <Header id="discovery-songs-title" title="Giai điệu mới" />
          {result.status !== "ready" ? <Status result={result} /> : <HomeRecommendations>{children}</HomeRecommendations>}
        </section>
        <AlbumShowcase />
        <ArtistGallery songs={songs} />
        <SoundtrackOfLife />
      </div>
    </section>
  );
}
