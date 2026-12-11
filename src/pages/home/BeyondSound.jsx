import { useRef } from "react";
import { ArrowDown, Music2, Radio } from "lucide-react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./beyond-sound.css";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const features = [
  { id: "feel", label: "Feel", title: "Cảm nhận", description: "Có những giai điệu khiến ta tìm thấy chính mình trong những cảm xúc tưởng chừng không thể diễn tả." },
  { id: "connect", label: "Connect", title: "Kết nối", description: "Vượt qua khoảng cách, ngôn ngữ và thời gian, âm nhạc trở thành một cách để con người thấu hiểu nhau." },
  { id: "inspire", label: "Inspire", title: "Cảm hứng", description: "Mỗi thanh âm mở ra một góc nhìn mới, đánh thức trí tưởng tượng và tạo nên những câu chuyện chưa từng được kể." },
];

export default function BeyondSound({ motion }) {
  const section = useRef(null);
  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add({ animated: "(prefers-reduced-motion: no-preference)", compact: "(max-width: 759px)" }, ({ conditions }) => {
      if (!conditions.animated) return;
      const scene = motion.current;
      const timeline = gsap.timeline({ scrollTrigger: {
        trigger: section.current, start: conditions.compact ? "top 73%" : "top 63%", end: "bottom 24%",
        scrub: .47, invalidateOnRefresh: true,
      } });
      const refresh = gsap.delayedCall(.09, () => ScrollTrigger.refresh()).pause();
      const layout = new ResizeObserver(() => refresh.restart(true));
      layout.observe(section.current.closest("main"));
      timeline.fromTo(scene, { progress: 0 }, { progress: 1, duration: 1, ease: "none" }, 0)
        .fromTo(scene, { assembly: 0 }, { assembly: .44, duration: conditions.compact ? .23 : .45, ease: "none" }, 0)
        .fromTo(section.current, { "--beyond-progress": 0 }, { "--beyond-progress": 1, duration: 1, ease: "none" }, 0)
        .from(".beyond-wordmark span", { clipPath: "inset(-16% -4% 100%)", yPercent: 14, duration: conditions.compact ? .14 : .24, ease: "power2.out" }, .025)
        .from(".beyond-wordmark em", { clipPath: "inset(-16% 100% -20% -4%)", y: 11, duration: conditions.compact ? .13 : .21, ease: "power2.out" }, conditions.compact ? .06 : .12)
        .fromTo(".beyond-echo", { yPercent: 12, opacity: .14 }, { yPercent: -11, opacity: .63, duration: .64, ease: "none" }, .03)
        .fromTo(".beyond-orbits", { rotate: -16, opacity: .2 }, { rotate: 7, opacity: .85, duration: .73, ease: "sine.inOut" }, 0)
        .from(".beyond-statement p", { opacity: .45, y: 8, stagger: .04, duration: .13, ease: "power2.out" }, conditions.compact ? .11 : .27)
        .fromTo(".beyond-echo", { opacity: .63 }, { opacity: .1, duration: .25, ease: "none", immediateRender: false }, .75);

      const cards = section.current.querySelectorAll(".beyond-feature");
      cards.forEach((card, index) => {
        gsap.timeline({ scrollTrigger: { trigger: card, start: "top 94%", end: "center 61%", scrub: .35 } })
          .from(card.querySelector(".beyond-art"), { clipPath: "inset(10% 7% 73%)", ease: "power2.out", duration: .6 })
          .from(card.querySelector("img"), { scale: 1.12, ease: "sine.out", duration: .8 }, 0)
          .from(card.querySelector("h3"), { clipPath: "inset(-12% 0 100%)", duration: .46 }, .23)
          .from(card.querySelector(".beyond-line"), { scaleX: 0, duration: .45 }, .25)
          .from(card.querySelector("p"), { opacity: .45, y: 7, duration: .4 }, .35);
        if (index !== 1) {
          gsap.fromTo(card.querySelector(".beyond-art img"), { yPercent: -3 }, { yPercent: 3, ease: "none",
            scrollTrigger: { trigger: card, start: "top bottom", end: "bottom top", scrub: .55 } });
        }
      });
      gsap.from(".beyond-next", { y: 9, opacity: .5, duration: .42, ease: "power2.out",
        scrollTrigger: { trigger: ".beyond-next", start: "top 94%", once: true } });
      return () => {
        layout.disconnect();
        refresh.kill();
      };
    }, section);
    return () => media.revert();
  }, { scope: section });

  return <section id="exhibition" ref={section} className="beyond-sound" aria-labelledby="lh-power-title">
    <div className="lh-shell">
      <header className="beyond-header">
        <span>03 / Beyond the Sound</span>
        <span>An immersive experience</span>
      </header>
      <div className="beyond-composition">
        <div className="beyond-orbits" aria-hidden="true"><i /><i /><i /></div>
        <div className="beyond-echo" aria-hidden="true">Cảm xúc</div>
        <h2 id="lh-power-title" className="beyond-wordmark"><span>Âm nhạc</span><em>không chỉ để nghe.</em></h2>
        <div className="beyond-model-anchor" aria-hidden="true">
          <div className="beyond-radio-fallback"><Music2 size={22} /><Radio size={87} strokeWidth={.85} /><Music2 size={19} /></div>
        </div>
      </div>
      <div className="beyond-statement">
        <p>Có những cảm xúc không thể gọi thành tên. Nhưng chỉ cần một giai điệu, bạn sẽ tìm thấy chúng.</p>
        <p>Âm nhạc đưa chúng ta trở về những ký ức, kết nối những tâm hồn và biến những khoảnh khắc bình thường thành điều đáng nhớ.</p>
      </div>
      <div className="beyond-features">
        {features.map((feature, index) => <article key={feature.id} className="beyond-feature">
          <div className="beyond-art" onPointerMove={(event) => {
            if (event.pointerType !== "mouse") return;
            const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
            event.currentTarget.style.setProperty("--spot-x", `${(event.clientX - left) / width * 100}%`);
            event.currentTarget.style.setProperty("--spot-y", `${(event.clientY - top) / height * 100}%`);
          }}>
            <img src={`/exhibition/beyond-${feature.id}.webp`} alt="" width="840" height="560" loading="lazy" />
          </div>
          <div className="beyond-feature-copy">
            <span className="beyond-index">0{index + 1} / {feature.label}</span><span className="beyond-line" aria-hidden="true" />
            <h3>{feature.title}</h3>
            <p>{feature.description}</p>
          </div>
        </article>)}
      </div>
      <div className="beyond-next"><a className="lh-button lh-outline" href="#frequencies">Tiếp tục hành trình <ArrowDown size={17} aria-hidden="true" /></a></div>
    </div>
  </section>;
}
