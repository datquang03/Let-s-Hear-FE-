import { useEffect, useState } from "react";

export default function useSpotlightMotion(tabs) {
  const [active, setActive] = useState("overview");
  useEffect(() => {
    const sections = tabs.map(([id]) => document.getElementById(id));
    const reveal = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("as-visible");
        reveal.unobserve(entry.target);
      }
    }, { rootMargin: "0px 0px 40px" });
    sections.slice(1).forEach(section => reveal.observe(section));
    let observer;
    const end = document.querySelector(".as-end");
    const atEnd = new IntersectionObserver(() => update());
    let top;
    function update() {
      const last = end.getBoundingClientRect().top <= innerHeight && scrollY > 0;
      const current = last ? sections.at(-1) : sections.findLast(section => section.getBoundingClientRect().top <= top + 1);
      setActive(current?.id ?? "overview");
    }
    function observe() {
      observer?.disconnect();
      top = document.querySelector(".as-nav:not([aria-hidden])").offsetHeight +
        (document.querySelector(".site-nav")?.offsetHeight ?? 72) + 20;
      // A narrow observation band tracks section starts even for a very tall tracklist.
      const bottom = Math.max(0, innerHeight - top - 1);
      observer = new IntersectionObserver(update, { rootMargin: "-" + top + "px 0px -" + bottom + "px 0px" });
      sections.forEach(section => observer.observe(section));
      update();
    }
    observe();
    atEnd.observe(end);
    window.addEventListener("resize", observe);
    return () => {
      reveal.disconnect();
      atEnd.disconnect();
      observer.disconnect();
      window.removeEventListener("resize", observe);
    };
  }, [tabs]);
  return active;
}
