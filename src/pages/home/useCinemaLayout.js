import { useEffect, useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useMusicPlayer } from "../../contexts/musicPlayerContext";

gsap.registerPlugin(ScrollTrigger);
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const navHeight = () => document.querySelector(".site-nav")?.getBoundingClientRect().bottom || 0;

function bounds(element) {
  const mini = document.querySelector(".music-mini");
  const bottom = mini?.getBoundingClientRect().top ?? innerHeight;
  const inset = parseFloat(getComputedStyle(element).marginBottom) || 12;
  const top = navHeight() + 6;
  const available = bottom - top - inset;
  const layout = available < 200 ? "bar" : available < 300 ? "side" : "normal";
  if (element.dataset.fit !== layout) element.dataset.fit = layout;
  return { left: 10, right: innerWidth - element.offsetWidth - 10,
    top, bottom: bottom - element.offsetHeight - inset };
}

export function useCinemaLayout(mode, manual, dispatch, restoring) {
  const root = useRef(null);
  const shell = useRef(null);
  const heroSlot = useRef(null);
  const screen = useRef(null);
  const last = useRef(null);
  const position = useRef(null);
  const gesture = useRef(null);
  const expanded = ["CINEMA_EXPANDED", "FLOATING_PLAYER", "FULLSCREEN"].includes(mode);
  const hasTrack = Boolean(useMusicPlayer().song);

  useLayoutEffect(() => {
    const base = root.current;
    const mini = document.querySelector(".music-mini");
    if (!mini) return;
    function measure() {
      const clearance = innerHeight - mini.getBoundingClientRect().top + 8;
      base.style.setProperty("--clearance", Math.ceil(clearance) + "px");
    }
    const resize = new ResizeObserver(measure);
    resize.observe(mini);
    measure();
    return () => {
      resize.disconnect();
      base.style.removeProperty("--clearance");
    };
  }, [hasTrack]);

  useLayoutEffect(() => {
    const motion = gsap.matchMedia();
    motion.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.from(".cinema-copy h1 span", { clipPath: "inset(100% 0 0)", y: 25,
        duration: .85, stagger: .09, ease: "power4.out" });
      gsap.from(".cinema-copy p, .cinema-copy .lh-actions", { opacity: 0, y: 12, duration: .7, stagger: .1 });
    }, root);
    return () => motion.revert();
  }, []);

  useLayoutEffect(() => {
    const el = shell.current;
    const base = root.current;
    const previous = last.current;
    last.current = mode;
    const duration = reduced() ? 0 : .62;
    const floating = mode === "FLOATING_PLAYER";
    const full = mode === "FULLSCREEN";
    const slot = expanded ? screen.current : heroSlot.current;
    const surface = el.querySelector(".cinema-video");
    const hero = heroSlot.current.getBoundingClientRect();
    const home = mode === "HERO_DEFAULT" || mode === "HERO_IMMERSIVE";
    const fromHero = previous === "HERO_DEFAULT" || previous === "CLOSED" || previous === "HERO_IMMERSIVE";
    const from = fromHero ? hero : el.getBoundingClientRect();
    const heroHeight = () => heroSlot.current.clientHeight - 56 -
      (parseFloat(getComputedStyle(base).getPropertyValue("--clearance")) || 0);
    const fromHeight = fromHero ? heroHeight() : surface.getBoundingClientRect().height;
    const startScroll = scrollY;
    const travel = mode === "CINEMA_EXPANDED" && previous !== "FULLSCREEN" && !restoring;
    const progress = { value: 0 };
    let disconnect;
    let interrupted = false;
    const interrupt = () => { interrupted = true; };
    const ctx = gsap.context(() => {
      gsap.killTweensOf(el);
      if (mode === "CLOSED") {
        gsap.to(el, { autoAlpha: 0, scale: .92, duration: duration * .55, overwrite: true });
        if (previous === "CINEMA_EXPANDED") {
          const frame = requestAnimationFrame(() => window.scrollTo({
            top: 0, behavior: reduced() ? "instant" : "smooth",
          }));
          disconnect = () => cancelAnimationFrame(frame);
        }
        return;
      }
      if (mode === "HERO_DEFAULT") {
        gsap.set(el, { position: "absolute", left: 0, top: 0, width: "100%" });
        gsap.to(el, { autoAlpha: 0, duration: previous === "HERO_IMMERSIVE" ? duration * .58 : 0 });
        return;
      }
      gsap.set(el, { position: floating || full ? "fixed" : "absolute", scale: 1, visibility: "visible" });
      gsap.to(el, { opacity: 1, duration: duration * .72, delay: home ? duration * .22 : 0 });
      if (travel) {
        window.addEventListener("wheel", interrupt, { passive: true });
        window.addEventListener("touchstart", interrupt, { passive: true });
      }
      function place() {
        if (gesture.current) return;
        const t = progress.value;
        if (travel && !arrived && !interrupted) {
          const end = screen.current.getBoundingClientRect().top + scrollY - navHeight();
          window.scrollTo({ top: gsap.utils.interpolate(startScroll, end, t), behavior: "instant" });
        }
        const rect = slot.getBoundingClientRect();
        const parent = base.getBoundingClientRect();
        let { left, top, width } = rect;
        if (floating) {
          width = innerWidth <= 760 ? clamp(innerWidth * .64, 264, 356) : clamp(innerWidth * .28, 356, 416);
          if (innerHeight < 540) width = clamp(width, Math.min(332, innerWidth - 20), 356);
          surface.style.height = "";
          el.style.width = width + "px";
          const b = bounds(el);
          left = position.current?.left ? b.left : b.right;
          top = clamp(position.current?.y ?? b.bottom, b.top, b.bottom);
        } else if (full) {
          width = innerWidth;
          left = top = 0;
        }
        const mix = gsap.utils.interpolate;
        el.style.width = mix(from.width, width, t) + "px";
        const targetHeight = home ? heroHeight() : rect.height;
        surface.style.height = floating || full ? "" : Math.max(200, mix(fromHeight, targetHeight, t)) + "px";
        el.style.left = (mix(from.left, left, t) - (floating || full ? 0 : parent.left)) + "px";
        el.style.top = (mix(from.top, top, t) - (floating || full ? 0 : parent.top)) + "px";
      }
      let arrived = false;
      if (!previous || home || full || previous === "FULLSCREEN" || !duration) {
        progress.value = 1;
        place();
        arrived = true;
      } else {
        gsap.to(progress, { value: 1, duration, ease: "power3.inOut", onUpdate: place, onComplete: () => { arrived = true; } });
      }
      const resize = new ResizeObserver(() => { if (progress.value === 1) place(); });
      resize.observe(slot);
      resize.observe(base);
      let mini = document.querySelector(".music-mini");
      if (mini && floating) resize.observe(mini);
      const mutation = new MutationObserver(() => {
        const next = document.querySelector(".music-mini");
        if (next === mini) return;
        if (mini) resize.unobserve(mini);
        mini = next;
        if (mini) resize.observe(mini);
        if (progress.value === 1) place();
      });
      if (floating) mutation.observe(document.getElementById("root"), { childList: true, subtree: true });
      window.addEventListener("resize", place);
      disconnect = () => {
        window.removeEventListener("wheel", interrupt);
        window.removeEventListener("touchstart", interrupt);
        resize.disconnect();
        mutation.disconnect();
        window.removeEventListener("resize", place);
      };
    });
    return () => {
      gesture.current = null;
      disconnect?.();
      ctx.kill(false);
      gsap.killTweensOf(el);
    };
  }, [mode, expanded, restoring]);

  useEffect(() => {
    if (!expanded || manual || mode === "FULLSCREEN") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < .2 && entry.boundingClientRect.top < 0) dispatch("scroll-away");
      if (entry.intersectionRatio >= .55) dispatch("scroll-back");
    }, { threshold: [0, .2, .55], rootMargin: "-" + navHeight() + "px 0px 0px" });
    const timer = setTimeout(() => observer.observe(screen.current), mode === "CINEMA_EXPANDED" && !reduced() ? 650 : 0);
    return () => { clearTimeout(timer); observer.disconnect(); };
  }, [dispatch, expanded, manual, mode]);

  useEffect(() => {
    const timer = setTimeout(() => ScrollTrigger.refresh(), reduced() ? 0 : 680);
    return () => clearTimeout(timer);
  }, [expanded]);

  function release(event) {
    const drag = gesture.current;
    if (!drag || drag.id !== event.pointerId) return;
    gesture.current = null;
    const el = shell.current;
    const b = bounds(el);
    const left = el.offsetLeft + el.offsetWidth / 2 < innerWidth / 2;
    const y = clamp(el.offsetTop, b.top, b.bottom);
    position.current = { left, y };
    gsap.to(el, { left: left ? b.left : b.right, top: y, scale: 1,
      duration: reduced() ? 0 : .32, ease: "back.out(1.15)", overwrite: "auto" });
  }
  const drag = {
    onPointerDown(event) {
      if (!event.isPrimary || event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      const el = shell.current;
      gsap.killTweensOf(el);
      gesture.current = { id: event.pointerId, x: event.clientX - el.offsetLeft, y: event.clientY - el.offsetTop };
      if (!reduced()) gsap.to(el, { scale: .985, duration: .15 });
    },
    onPointerMove(event) {
      const d = gesture.current;
      if (!d || d.id !== event.pointerId) return;
      const el = shell.current;
      const b = bounds(el);
      el.style.left = clamp(event.clientX - d.x, b.left, b.right) + "px";
      el.style.top = clamp(event.clientY - d.y, b.top, b.bottom) + "px";
    },
    onLostPointerCapture: release,
  };
  return { root, shell, heroSlot, screen, expanded, drag };
}
