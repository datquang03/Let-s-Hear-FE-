import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Disc3 } from "lucide-react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./soundtrack-of-life.css";

gsap.registerPlugin(useGSAP, Flip, ScrollTrigger);

const moments = [
  { id: "morning", time: "06:00", name: "Bình minh", subtitle: "Morning Ritual", color: "#ffd38f", tone: "#583126", speed: .48, to: "/songs", cta: "Tìm nhạc cho buổi sáng", text: "Đánh thức ngày mới bằng những giai điệu nhẹ nhàng, như vệt nắng đầu tiên đi qua khung cửa.", wave: [25, 39, 51, 42, 67, 82, 58, 40, 49, 65, 53, 31, 39, 21, 33, 14] },
  { id: "zone", time: "14:00", name: "Khoảng riêng", subtitle: "In My Zone", color: "#b6b6ff", tone: "#27284b", speed: .63, to: "/songs?view=all", cta: "Duyệt thư viện bài hát", text: "Tạm rời xa những ồn ào. Khi âm thanh vừa đủ, bạn có thể dành trọn sự chú ý cho điều đang làm.", wave: [33, 62, 38, 62, 38, 75, 42, 75, 42, 62, 38, 62, 38, 62, 33, 57] },
  { id: "golden", time: "18:00", name: "Hoàng hôn", subtitle: "Golden Hour", color: "#ffc09c", tone: "#5c2a42", speed: .71, to: "/albums", cta: "Khám phá album", text: "Khi thành phố chậm lại, để những giai điệu kể tiếp câu chuyện còn dang dở của một ngày.", wave: [16, 30, 58, 72, 87, 56, 42, 68, 92, 81, 51, 46, 63, 46, 29, 17] },
  { id: "midnight", time: "00:00", name: "Đêm muộn", subtitle: "After Midnight", color: "#b9a2ff", tone: "#21234f", speed: .39, to: "/search", cta: "Tìm một giai điệu đêm", text: "Khi phố đã yên, dành một khoảng lặng cho những suy nghĩ và những thanh âm còn ở lại.", wave: [12, 17, 32, 55, 26, 20, 47, 72, 32, 18, 30, 59, 41, 22, 34, 19] },
].map((moment) => ({ ...moment, image: `/exhibition/life-${moment.id}.webp` }));

function VinylDisplay({ moment }) {
  const stage = useRef(null);
  const selected = useRef(moment);
  useLayoutEffect(() => { selected.current = moment; }, [moment]);

  useEffect(() => {
    const host = stage.current;
    const media = window.matchMedia("(min-width: 768px) and (prefers-reduced-motion: no-preference)");
    let mounted = true;
    let visible = false;
    let dispose;
    async function update() {
      if (!visible || !media.matches) {
        dispose?.();
        dispose = undefined;
        return;
      }
      try {
        const { startSoundtrackScene } = await import("./soundtrackScene");
        if (mounted && visible && media.matches && !dispose) {
          dispose = startSoundtrackScene(host, moments, () => selected.current);
        }
      } catch {
        if (mounted) host.removeAttribute("data-webgl");
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      void update();
    }, { threshold: .08 });
    observer.observe(host);
    media.addEventListener("change", update);
    return () => {
      mounted = false;
      observer.disconnect();
      media.removeEventListener("change", update);
      dispose?.();
    };
  }, []);

  return <div className="life-vinyl" ref={stage} aria-hidden="true">
    <div className="life-vinyl-fallback" style={{ "--sleeve": `url("${moment.image}")` }}>
      <span /><span />
    </div>
  </div>;
}

export default function SoundtrackOfLife() {
  const section = useRef(null);
  const gallery = useRef(null);
  const detail = useRef(null);
  const flipState = useRef(null);
  const [index, setIndex] = useState(0);
  const active = moments[index];

  function choose(next) {
    if (next === index) return;
    const panels = gallery.current.querySelectorAll(".life-panel");
    if (window.matchMedia("(min-width: 768px) and (prefers-reduced-motion: no-preference)").matches) {
      flipState.current = Flip.getState(panels);
    }
    setIndex(next);
  }

  useGSAP(() => {
    if (flipState.current) {
      Flip.from(flipState.current, { duration: .61, ease: "power3.inOut", scale: false, overwrite: true });
      flipState.current = null;
    }
    if (window.matchMedia("(prefers-reduced-motion: no-preference)").matches) {
      gsap.fromTo(detail.current.children, { clipPath: "inset(0 0 100% 0)", y: 9 },
        { clipPath: "inset(-12% -8%)", y: 0, stagger: .06, duration: .42, ease: "power2.out", overwrite: "auto",
          scrollTrigger: { trigger: detail.current, start: "top 94%", once: true } });
    }
  }, { scope: section, dependencies: [index], revertOnUpdate: true });

  useGSAP(() => {
    const motion = gsap.matchMedia();
    motion.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.timeline({ scrollTrigger: { trigger: ".life-intro", start: "top 88%", once: true } })
        .from(".life-kicker > *", { x: -9, opacity: 0, stagger: .09, duration: .33 })
        .from(".life-intro h3 > *", { clipPath: "inset(0 0 100%)", yPercent: 24, stagger: .11, duration: .64, ease: "power3.out" }, "<.12")
        .from(".life-intro p", { opacity: 0, y: 14, duration: .4 }, "<.24");
      gsap.timeline({ scrollTrigger: { trigger: gallery.current, start: "top 91%", once: true } })
        .from(".life-panel-mask", { clipPath: "inset(100% 0 0)", y: 14, stagger: .073, duration: .65, ease: "power3.out" })
        .from(".life-art", { scale: 1.15, stagger: .073, duration: .75, ease: "power2.out" }, "<")
        .from(".life-panel-text, .life-panel-meta", { opacity: 0, y: 10, stagger: .04, duration: .37 }, "<.22");
      gsap.from(".life-wave", { clipPath: "inset(0 100% 0 0)", ease: "none",
        scrollTrigger: { trigger: ".life-details", start: "top 96%", end: "center 65%", scrub: .45 } });
      gsap.fromTo(".life-atmosphere", { opacity: .3 }, { opacity: 1, ease: "none",
        scrollTrigger: { trigger: section.current, start: "top 94%", end: "top 32%", scrub: true } });
    }, section);
    motion.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(".life-panel-art", { yPercent: -3 }, { yPercent: 3, ease: "none",
        scrollTrigger: { trigger: gallery.current, start: "top bottom", end: "bottom top", scrub: .65 } });
      gsap.to(".life-panel-mask", { rotateX: -5, y: -12, ease: "none",
        scrollTrigger: { trigger: section.current, start: "bottom 68%", end: "bottom top", scrub: .65 } });
    }, section);
    return () => motion.revert();
  }, { scope: section });

  function navigatePanels(event, from) {
    const offsets = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    const next = event.key === "Home" ? 0 : event.key === "End" ? moments.length - 1
      : (from + offsets[event.key] + moments.length) % moments.length;
    if (!Number.isInteger(next)) return;
    event.preventDefault();
    choose(next);
    gallery.current.children[next].focus();
  }

  return <section id="discovery-moments" className="life-section" ref={section} aria-labelledby="life-heading"
    style={{ "--life-accent": active.color, "--life-tone": active.tone }}>
    <div className="life-atmosphere" aria-hidden="true" />
    <header className="life-intro">
      <div>
        <div className="life-kicker"><Disc3 size={16} aria-hidden="true" /><span>The Soundtrack of Life</span></div>
        <h3 id="life-heading"><span>Mỗi khoảnh khắc,</span><em>một giai điệu.</em></h3>
      </div>
      <p>Âm nhạc không chỉ lấp đầy sự im lặng. Nó lưu giữ những khoảnh khắc mà lời nói không thể diễn tả. Tìm thấy thanh âm dành riêng cho từng thời điểm trong ngày của bạn.</p>
    </header>
    <div className="life-panels" ref={gallery} role="group" aria-label="Chọn một khoảnh khắc">
      {moments.map((moment, i) => <button key={moment.id} type="button" className="life-panel" aria-pressed={i === index}
        aria-controls="life-moment-details" style={{ "--panel-accent": moment.color }}
        onClick={() => choose(i)} onKeyDown={(event) => navigatePanels(event, i)}
        onPointerMove={(event) => {
          if (event.pointerType !== "mouse") return;
          const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
          event.currentTarget.style.setProperty("--spot-x", `${(event.clientX - left) / width * 100}%`);
          event.currentTarget.style.setProperty("--spot-y", `${(event.clientY - top) / height * 100}%`);
        }}>
        <span className="life-panel-mask">
          <span className="life-panel-art"><img className="life-art" src={moment.image} alt="" width="760" height="950" loading="lazy" /></span>
          <span className="life-panel-meta"><span>0{i + 1}</span><span>{moment.time}</span></span>
          <span className="life-panel-text"><small>{moment.subtitle}</small><strong>{moment.name}</strong></span>
          <ArrowUpRight className="life-panel-arrow" size={20} aria-hidden="true" />
        </span>
      </button>)}
    </div>
    <div className="life-details" id="life-moment-details">
      <div className="life-detail-copy" aria-live="polite" ref={detail}>
        <h4>{active.name}</h4>
        <p>{active.text}</p>
        <Link className="lh-button lh-outline" to={active.to}>{active.cta}<ArrowUpRight size={17} aria-hidden="true" /></Link>
      </div>
      <div className="life-wave" aria-hidden="true">
        {active.wave.map((height, i) => <i key={i} style={{ "--wave-height": `${height}%`, "--wave-delay": `${i * -.105}s` }} />)}
      </div>
      <VinylDisplay moment={active} />
    </div>
  </section>;
}
