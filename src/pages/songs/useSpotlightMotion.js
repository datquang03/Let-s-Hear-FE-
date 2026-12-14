import { useLayoutEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export default function useSpotlightMotion(root) {
  useLayoutEffect(() => {
    const page = root.current;
    const hero = page.querySelector(".as-hero");
    const motion = gsap.matchMedia();
    const select = gsap.utils.selector(page);
    const resize = new ResizeObserver(() => ScrollTrigger.refresh());
    resize.observe(page);
    try {
      motion.add("(prefers-reduced-motion: no-preference)", () => {
        const photo = select(".as-photo")[0];
        gsap.from(select(".as-copy small, .as-copy h1 span, .as-stats, .as-actions"), {
          opacity: 0, y: 26, duration: .78, stagger: { amount: .42 }, ease: "power3.out",
        });
        gsap.from(photo, { clipPath: "inset(0 0 0 85%)", duration: 1.25, ease: "power3.out" });
        gsap.to(photo, { scale: 1.09, yPercent: 7, opacity: .6,
          scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: .6 } });
        select(".as-section").forEach(section => {
          const items = [...section.querySelectorAll("h2, li, .as-shelf > a, dl, .as-prose p")].slice(0, 16);
          gsap.from(items, { opacity: 0, y: 18, duration: .55, stagger: { amount: .32 },
            scrollTrigger: { trigger: section, start: "top 96%", once: true } });
        });
        const story = select(".as-story .as-portrait")[0];
        if (story) {
          gsap.from(story, { clipPath: "inset(0 0 95% 0)", duration: .95,
            scrollTrigger: { trigger: story, start: "top 95%", once: true } });
          gsap.fromTo(story, { yPercent: -3 }, { yPercent: 3,
            scrollTrigger: { trigger: story, scrub: .55 } });
        }
        if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
        const x = gsap.quickTo(select(".as-photo .as-portrait")[0], "x", { duration: .7 });
        const y = gsap.quickTo(select(".as-photo .as-portrait")[0], "y", { duration: .7 });
        const wave = gsap.quickTo(select(".as-waves")[0], "x", { duration: 1 });
        function move(e) {
          const rect = hero.getBoundingClientRect();
          const offset = (e.clientX - rect.left) / rect.width - .5;
          x(offset * 28);
          y(((e.clientY - rect.top) / rect.height - .5) * 22);
          wave(-offset * 48);
        }
        function reset() { x(0); y(0); wave(0); }
        hero.addEventListener("pointermove", move);
        hero.addEventListener("pointerleave", reset);
        return () => {
          hero.removeEventListener("pointermove", move);
          hero.removeEventListener("pointerleave", reset);
        };
      });
    } catch {
      motion.revert();
    }
    return () => { resize.disconnect(); motion.revert(); };
  }, [root]);
}