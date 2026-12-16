import { Link } from "react-router-dom";
import { ArrowUpRight, Disc3, Heart, ListMusic } from "lucide-react";
import HomeCinemaHero from "./HomeCinemaHero";
import songApi from "../../services/songApi";
import useSongRequest from "../songs/useSongRequest";
import HomeDiscovery from "./HomeDiscovery";
import { DiscoveryTrackSlider } from "./DiscoveryMusic";
import HomeFeatures from "./HomeFeatures";
import "./homepage.css";

const SONG_LIMIT = 12;
const requestRecent = (signal) =>
  songApi.getAllSongs({ page: 1, limit: SONG_LIMIT }, { signal });

export default function Homepage() {
  const recent = useSongRequest(requestRecent);
  const songs = recent.response?.data ?? [];

  return (
    <div className="lh-home">
      <div className="lh-scroll-progress" aria-hidden="true" />
      <main>
        <HomeCinemaHero />
        <nav className="lh-shortcuts" aria-label="Khám phá Let’s Hear">
          <div className="lh-shell lh-shortcuts-inner">
            <Link to="/songs">
              <ListMusic size={21} aria-hidden="true" />
              <span>Thư viện bài hát<small>Tìm bản nhạc bạn muốn nghe.</small></span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
            <Link to="/albums">
              <Disc3 size={21} aria-hidden="true" />
              <span>Album<small>Nghe trọn một câu chuyện.</small></span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
            <Link to="/favorites">
              <Heart size={21} aria-hidden="true" />
              <span>Nhạc đã thích<small>Nghe lại bài bạn đã lưu.</small></span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </nav>

        <HomeDiscovery songs={songs} result={recent}>
          {songs.length ? <DiscoveryTrackSlider songs={songs} label="Bài hát mới" /> : <p className="lh-track-state">Thư viện chưa có bài hát.</p>}
        </HomeDiscovery>
        <HomeFeatures />
      </main>

      <footer className="lh-footer">
        <div className="lh-shell lh-footer-inner">
          <Link className="lh-footer-brand" to="/">
            <Disc3 size={23} aria-hidden="true" /> Let’s Hear
          </Link>
          <nav aria-label="Liên kết cuối trang">
            <Link to="/songs">Bài hát</Link>
            <Link to="/albums">Album</Link>
            <Link to="/search">Tìm kiếm</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
