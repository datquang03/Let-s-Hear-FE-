import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, AudioLines, ChevronLeft, ChevronRight, Play, Radio, SkipForward, Square } from "lucide-react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { registerAudioSource, requestAudioFocus } from "../../contexts/audioFocus";
import usePlaybackAccess from "../../contexts/usePlaybackAccess";
import songApi from "../../services/songApi";
import useSongRequest from "../songs/useSongRequest";
import { frequencyStations } from "./frequencyStations";
import "./frequency-studio.css";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const tickMarks = Array.from({ length: 49 }, (_, index) => index);

function StationLink({ station }) {
  const result = useSongRequest(requestForStation[station.index]);
  const hasSongs = result.status === "ready" && Boolean(result.response?.data?.length);
  const to = hasSongs ? `/search?${new URLSearchParams({ genre: station.name })}` : "/songs";
  return <Link className="lh-button lh-outline studio-link" to={to}>
    {hasSongs ? `Khám phá ${station.name}` : "Mở thư viện nhạc"} <ArrowUpRight size={16} aria-hidden="true" />
  </Link>;
}

const requestForStation = frequencyStations.map(({ name }) =>
  (signal) => songApi.getSongsByGenre(name, { page: 1, limit: 1 }, { signal }));

export default function FrequencyStudio({ station, previous, chooseStation, previewRef }) {
  const root = useRef(null);
  const touch = useRef(null);
  const audio = useRef(null);
  const request = useRef(0);
  const requested = useRef(false);
  const [preview, setPreview] = useState("idle");
  const total = frequencyStations.length;

  const stopPreview = useCallback(() => {
    request.current++;
    requested.current = false;
    audio.current.pause();
    audio.current.currentTime = 0;
    setPreview("idle");
  }, []);

  useEffect(() => registerAudioSource("station", () => {
    if (requested.current) stopPreview();
  }), [stopPreview]);

  const requirePlayback = usePlaybackAccess(stopPreview);

  async function tune(index) {
    if (!requirePlayback()) return;
    chooseStation(index);
    const element = audio.current;
    const source = `/exhibition/audio/${frequencyStations[index].slug}.wav`;
    if (requested.current && element.getAttribute("src") === source) return;
    requestAudioFocus("station");
    const revision = ++request.current;
    requested.current = true;
    setPreview("loading");
    if (element.getAttribute("src") !== source) element.src = source;
    else element.currentTime = 0;
    try {
      await element.play();
    } catch (error) {
      if (revision !== request.current || error.name === "AbortError") return;
      requested.current = false;
      setPreview("error");
    }
  }

  useImperativeHandle(previewRef, () => ({ tune }));

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      frequencyStations.forEach(({ image }) => { new Image().src = image; });
      observer.disconnect();
    }, { rootMargin: "240px" });
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);

  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.timeline({ scrollTrigger: { trigger: ".studio-intro", start: "top 87%", once: true } })
        .from(".studio-kicker, .studio-readout", { y: 10, opacity: 0, duration: .36, stagger: .06 })
        .from(".studio-intro h2 > *", { clipPath: "inset(-14% -4% 100%)", yPercent: 18, duration: .68, stagger: .1, ease: "power3.out" }, "<.12")
        .from(".studio-intro p", { opacity: 0, y: 8, duration: .52 }, "<.28");
      gsap.timeline({ scrollTrigger: { trigger: ".studio-tuner", start: "top 91%", once: true } })
        .from(".studio-ruler", { clipPath: "inset(0 100% 0 0)", ease: "power3.out", duration: .75 })
        .from(".studio-stations button", { y: 7, opacity: 0, stagger: .055, duration: .38 }, "<.18");
      gsap.fromTo(".studio-stage-fx", { opacity: .45, scale: .95 }, { opacity: 1, scale: 1,
        scrollTrigger: { trigger: ".studio-model-anchor", start: "top bottom", end: "center 45%", scrub: .65 } });
      gsap.to(".studio-stage-fx", { y: -28, opacity: .25, ease: "none", immediateRender: false,
        scrollTrigger: { trigger: ".studio-model-anchor", start: "bottom 41%", end: "bottom top", scrub: .65 } });
    }, root);
    return () => media.revert();
  }, { scope: root });

  useGSAP(() => {
    if (!previous || !window.matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
    gsap.timeline({ defaults: { ease: "power3.out", overwrite: "auto" } })
      .fromTo(".studio-readout strong", { y: 9, opacity: .4 }, { y: 0, opacity: 1, duration: .28 })
      .fromTo(".studio-genre-name", { opacity: .24, scale: .97 }, { opacity: 1, scale: 1, duration: .58 }, 0)
      .fromTo(".studio-art-new", { opacity: 0, clipPath: "inset(0 12% 0 0)" }, { opacity: 1, clipPath: "inset(0)", duration: .82 }, .06)
      .fromTo(".studio-story h3, .studio-story p", { clipPath: "inset(-12% 0 100%)", y: 10 },
        { clipPath: "inset(-16% -5%)", y: 0, stagger: .1, duration: .55 }, .14);
  }, { scope: root, dependencies: [station.index], revertOnUpdate: true });

  function step(delta) { void tune((station.index + delta + total) % total); }

  function selectWithKeyboard(event) {
    if (event.target.tagName === "INPUT") return;
    const direction = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    const next = event.key === "Home" ? 0 : event.key === "End" ? total - 1
      : (station.index + direction + total) % total;
    if (!Number.isInteger(next)) return;
    event.preventDefault();
    void tune(next);
    if (event.target.closest(".studio-stations")) {
      root.current.querySelectorAll(".studio-stations button")[next].focus();
    }
  }

  return <section id="frequencies" className="lh-screen frequency-studio" ref={root} aria-labelledby="studio-title"
    data-station={station.slug} style={{ "--studio-signal": station.color, "--studio-tone": station.tone, "--studio-dance-beat": `${120 / station.bpm}s` }}>
    <div className="lh-shell studio-shell">
      <header className="studio-intro">
        <div>
          <div className="studio-kicker"><AudioLines size={17} aria-hidden="true" /> Interactive Frequency Studio</div>
          <h2 id="studio-title"><span>Tìm tần số</span><em>của riêng bạn.</em></h2>
        </div>
        <p>Mỗi thể loại là một thế giới âm thanh. Xoay núm radio hoặc kéo kim dò để tìm tần số của riêng bạn.</p>
        <div className="studio-readout" aria-hidden="true">
          <span>TRẠM 0{station.index + 1} / 0{total}</span>
          <div><strong>{station.frequency}</strong> <small>FM</small></div>
        </div>
      </header>
      <div className="studio-model-anchor"
        onTouchStart={(event) => {
          const turning = event.currentTarget.closest(".lh-exhibition").hasAttribute("data-knob-drag");
          touch.current = !turning && event.touches.length === 1 ? event.touches[0] : null;
        }}
        onTouchCancel={() => { touch.current = null; }}
        onTouchEnd={(event) => {
          const start = touch.current;
          const end = event.changedTouches[0];
          touch.current = null;
          if (!start || !end || event.defaultPrevented) return;
          const delta = start.clientX - end.clientX;
          if (Math.abs(delta) > 42 && Math.abs(delta) > Math.abs(start.clientY - end.clientY)) step(Math.sign(delta));
        }}>
        <div className="studio-stage-fx" aria-hidden="true">
          <span className="studio-genre-name">{station.name}</span>
          <div className="studio-halo" />
        </div>
        <button className="studio-radio-fallback" type="button" aria-label={`Nghe thử ${station.name}`} onClick={() => void tune(station.index)}>
          <Radio size={45} strokeWidth={1.15} />
          <span className="studio-radio-speakers"><i /><i /></span>
        </button>
      </div>
      <div className="studio-tuner" role="group" aria-label="Bộ dò tần số tượng trưng" onKeyDown={selectWithKeyboard}>
        <button type="button" className="studio-step" aria-label="Trạm trước" onClick={() => step(-1)}><ChevronLeft size={21} aria-hidden="true" /></button>
        <div className="studio-track" style={{ "--tuned": station.index / (total - 1) }}>
          <div className="studio-ruler">
            <div className="studio-ticks" aria-hidden="true">{tickMarks.map((mark) => <i key={mark} data-major={mark % 12 === 0} data-middle={mark % 6 === 0} />)}</div>
            <div className="studio-progress" aria-hidden="true"><i /></div>
            <input type="range" min="0" max={total - 1} step="1" value={station.index}
              aria-label="Dò tần số" aria-valuetext={`${station.frequency} FM · ${station.name}`}
              onChange={(event) => void tune(Number(event.target.value))} />
          </div>
          <div className="studio-stations">
            {frequencyStations.map((item) => <button key={item.name} type="button" aria-pressed={item.index === station.index}
              onClick={() => void tune(item.index)}>
              <span>{item.frequency}</span><strong>{item.name}</strong>
            </button>)}
          </div>
        </div>
        <button type="button" className="studio-step" aria-label="Trạm tiếp theo" onClick={() => step(1)}><ChevronRight size={21} aria-hidden="true" /></button>
        <output className="sr-only" aria-live="polite">{station.frequency} FM · {station.name}</output>
      </div>
      <div className="studio-story">
        <div className="studio-art" aria-hidden="true" onPointerMove={(event) => {
          if (event.pointerType !== "mouse") return;
          const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
          event.currentTarget.style.setProperty("--art-x", `${(event.clientX - left) / width * 100}%`);
          event.currentTarget.style.setProperty("--art-y", `${(event.clientY - top) / height * 100}%`);
        }}>
          {previous && <img src={previous.image} alt="" className="studio-art-old" />}
          <img src={station.image} alt="" className="studio-art-new" width="760" height="570" loading="lazy" />
        </div>
        <div className="studio-story-copy">
          <h3>{station.title}</h3>
          <p>{station.description}</p>
          <div className="studio-preview" data-playing={preview === "playing"}>
            <audio ref={audio} preload="none" onEnded={stopPreview}
              onPlaying={() => { if (requested.current) setPreview("playing"); }}
              onWaiting={() => { if (requested.current) setPreview("loading"); }} />
            <div className="studio-preview-controls">
              {preview === "playing" || preview === "loading" ? (
                <button type="button" className="lh-button lh-outline" onClick={stopPreview}>
                  <Square size={14} fill="currentColor" aria-hidden="true" /> Dừng nghe thử
                </button>
              ) : (
                <button type="button" className="lh-button lh-outline" onClick={() => void tune(station.index)}>
                  <Play size={15} fill="currentColor" aria-hidden="true" /> Nghe thử
                </button>
              )}
              <span className="studio-preview-duration">0:15</span>
              <button type="button" className="lh-button lh-outline" onClick={() => step(1)} aria-label="Nghe thử trạm kế tiếp">
                <SkipForward size={16} aria-hidden="true" /> Trạm kế
              </button>
            </div>
            {preview === "error" && <small role="status">Không phát được đoạn nghe thử. Bạn có thể bấm để thử lại.</small>}
          </div>
          <StationLink key={station.name} station={station} />
        </div>
      </div>
    </div>
  </section>;
}
