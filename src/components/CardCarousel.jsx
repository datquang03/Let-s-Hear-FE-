import { Children, useEffect, useId, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import "./card-carousel.css";

const EDGE_TOLERANCE = 2;
const SWIPE_DISTANCE = 42;
const DRAG_DISTANCE = 6;
const WHEEL_PAUSE = 160;

function edges(track) {
  const end = Math.max(0, track.scrollWidth - track.clientWidth);
  return { end, atStart: track.scrollLeft <= EDGE_TOLERANCE, atEnd: track.scrollLeft >= end - EDGE_TOLERANCE };
}

function scrollTo(track, left) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  track.scrollTo({ left, behavior: reducedMotion ? "instant" : "smooth" });
}

function move(track, direction) {
  const { end, atStart, atEnd } = edges(track);
  if (end <= EDGE_TOLERANCE) return;
  if (direction > 0 && atEnd) return scrollTo(track, 0);
  if (direction < 0 && atStart) return scrollTo(track, end);

  const [first, second] = track.children;
  const step = second ? second.offsetLeft - first.offsetLeft : track.clientWidth;
  scrollTo(track, track.scrollLeft + direction * step);
}

export default function CardCarousel({ children, label, className = "", list = false, progress = false }) {
  const trackRef = useRef(null);
  const touchStart = useRef(null);
  const cleanupDrag = useRef(null);
  const suppressClick = useRef(false);
  const id = useId();
  const [overflow, setOverflow] = useState(false);
  const count = Children.count(children);
  const Track = list ? "ul" : "div";

  useEffect(() => () => cleanupDrag.current?.(), []);

  useEffect(() => {
    const track = trackRef.current;
    const measure = () => setOverflow(edges(track).end > EDGE_TOLERANCE);
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    track.querySelectorAll(":scope > *").forEach((card) => observer.observe(card));
    measure();

    let lastWheel = -Infinity;
    function wrapWheel(event) {
      if (event.ctrlKey || event.metaKey) return;
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.shiftKey ? event.deltaY : 0;
      if (!delta) return;
      const freshGesture = event.timeStamp - lastWheel > WHEEL_PAUSE;
      lastWheel = event.timeStamp;
      const { end, atStart, atEnd } = edges(track);
      if (end <= EDGE_TOLERANCE) return;
      if ((delta > 0 && atEnd) || (delta < 0 && atStart)) {
        event.preventDefault();
        if (freshGesture) move(track, Math.sign(delta));
      }
    }

    track.addEventListener("wheel", wrapWheel, { passive: false });
    return () => {
      observer.disconnect();
      track.removeEventListener("wheel", wrapWheel);
    };
  }, [count]);

  function beginSwipe(event) {
    if (event.touches.length !== 1) {
      touchStart.current = null;
      return;
    }
    const { clientX, clientY } = event.touches[0];
    const { atStart, atEnd } = edges(trackRef.current);
    touchStart.current = { clientX, clientY, atStart, atEnd };
  }

  function finishSwipe(event) {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || !event.changedTouches.length) return;
    const { clientX, clientY } = event.changedTouches[0];
    const delta = start.clientX - clientX;
    if (Math.abs(delta) < SWIPE_DISTANCE || Math.abs(delta) <= Math.abs(start.clientY - clientY)) return;
    if ((delta > 0 && start.atEnd) || (delta < 0 && start.atStart)) move(trackRef.current, Math.sign(delta));
  }

  function beginDrag(event) {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick.current = false;
    if (event.pointerType !== "mouse") return;

    const track = event.currentTarget;
    const { end, atStart, atEnd } = edges(track);
    if (end <= EDGE_TOLERANCE) return;
    event.preventDefault();
    cleanupDrag.current?.();
    const { pointerId, clientX, clientY } = event;
    const startLeft = track.scrollLeft;
    let started = false;

    const listeners = new AbortController();
    const { signal } = listeners;
    const cleanup = () => {
      listeners.abort();
      delete track.dataset.dragging;
      cleanupDrag.current = null;
    };
    cleanupDrag.current = cleanup;

    function dragCards(pointer) {
      if (pointer.pointerId !== pointerId) return;
      const distance = clientX - pointer.clientX;
      if (!started) {
        if (Math.abs(distance) < DRAG_DISTANCE || Math.abs(distance) <= Math.abs(clientY - pointer.clientY)) return;
        started = true;
        suppressClick.current = true;
        track.dataset.dragging = "true";
      }
      track.scrollTo({ left: startLeft + distance, behavior: "instant" });
    }

    function finishDrag(pointer) {
      if (pointer.pointerId !== pointerId) return;
      cleanup();
      if (!started || pointer.type !== "pointerup") return;
      const distance = clientX - pointer.clientX;
      if ((atEnd && distance >= SWIPE_DISTANCE) || (atStart && distance <= -SWIPE_DISTANCE)) move(track, Math.sign(distance));
    }

    window.addEventListener("pointermove", dragCards, { signal });
    window.addEventListener("pointerup", finishDrag, { signal });
    window.addEventListener("pointercancel", finishDrag, { signal });
    window.addEventListener("blur", cleanup, { signal });
  }

  return (
    <div className={`card-carousel ${className}`} role="region" aria-label={label} data-progress={progress && overflow}>
      <Track className="card-carousel__track" id={id} ref={trackRef} tabIndex={overflow ? 0 : undefined} data-overflow={overflow}
        data-lenis-prevent-horizontal
        onTouchStart={beginSwipe} onTouchEnd={finishSwipe} onTouchCancel={() => { touchStart.current = null; }}
        onPointerDown={beginDrag}
        onDragStart={(event) => { if (overflow) event.preventDefault(); }}
        onClickCapture={(event) => {
          if (!suppressClick.current || event.detail === 0) return;
          suppressClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
        onKeyDown={(event) => {
          if (!overflow || event.currentTarget !== event.target || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
          event.preventDefault();
          move(trackRef.current, event.key === "ArrowRight" ? 1 : -1);
        }}>
        {children}
      </Track>
      {progress && overflow && <div className="card-carousel__progress" aria-hidden="true"><span /></div>}
      {overflow && <>
        <button className="card-carousel__arrow card-carousel__arrow--previous" type="button" aria-label={`Cuộn trái: ${label}`} aria-controls={id} onClick={() => move(trackRef.current, -1)}>
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <button className="card-carousel__arrow card-carousel__arrow--next" type="button" aria-label={`Cuộn phải: ${label}`} aria-controls={id} onClick={() => move(trackRef.current, 1)}>
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </>}
    </div>
  );
}
