import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Disc3, Heart, Search } from "lucide-react";
import useAuth from "../../contexts/useAuth";
import BeyondSound from "./BeyondSound";
import FrequencyStudio from "./FrequencyStudio";
import { frequencyStations } from "./frequencyStations";
import "./home-features.css";

export default function HomeFeatures() {
  const { currentUser, isLoading } = useAuth();
  const [selection, setSelection] = useState({ index: 1, previous: null });
  const mood = frequencyStations[selection.index];
  const moodRef = useRef(mood);
  const story = useRef(null);
  const stage = useRef(null);
  const preview = useRef(null);
  const beyondMotion = useRef({ progress: 0, assembly: 0 });

  const chooseStation = useCallback((next) => {
    const previous = moodRef.current;
    if (next === previous.index) return;
    moodRef.current = frequencyStations[next];
    setSelection({ index: next, previous });
  }, []);

  useEffect(() => {
    const root = story.current;
    const canvasHost = stage.current;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let teardown;
    let revision = 0;
    const load = async () => {
      const tick = ++revision;
      teardown?.();
      teardown = undefined;
      if (motion.matches) return;
      try {
        const { startMusicScene } = await import("./musicScene");
        if (tick === revision) {
          teardown = startMusicScene(canvasHost, root, () => moodRef.current, chooseStation, () => beyondMotion.current,
            (index) => preview.current?.tune(index));
        }
      } catch {
        if (tick === revision) root.dataset.webgl = "fallback";
      }
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      void load();
      motion.addEventListener("change", load);
    }, { rootMargin: "560px" });
    observer.observe(root);
    return () => {
      revision++;
      observer.disconnect();
      motion.removeEventListener("change", load);
      teardown?.();
    };
  }, [chooseStation]);

  return <div className="lh-exhibition" ref={story} style={{ "--exhibit-accent": mood.color }}>
    <div className="lh-exhibition-stage" ref={stage} aria-hidden="true" />
    <BeyondSound motion={beyondMotion} />

    <FrequencyStudio station={mood} previous={selection.previous} chooseStation={chooseStation} previewRef={preview} />

    <section className="lh-screen lh-exhibit lh-exhibit--final" aria-labelledby="lh-universe-title">
      <div className="lh-shell lh-universe">
        <h2 id="lh-universe-title"><span>Một vũ trụ</span> <em>âm thanh.</em></h2>
        <div className="lh-universe-visual" aria-hidden="true" />
        <div className="lh-universe-links">
          <Link className="lh-button lh-primary" to="/songs"><Search size={17} aria-hidden="true" /> Khám phá thư viện</Link>
          <Link className="lh-button lh-outline" to="/albums"><Disc3 size={17} aria-hidden="true" /> Duyệt album</Link>
          {!isLoading && <Link className="lh-button lh-outline" to={currentUser ? "/favorites" : "/register"}>
            <Heart size={17} aria-hidden="true" /> {currentUser ? "Nhạc đã thích" : "Tạo tài khoản"}
          </Link>}
        </div>
      </div>
    </section>
  </div>;
}
