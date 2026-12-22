import { useEffect, useRef } from "react";

// Work in scroll coordinates so a drag can pass beyond the rendered window.
export default function useQueueDrag(rows, lane, player) {
  const cleanup = useRef(null);
  useEffect(() => () => cleanup.current?.(), [rows]);
  return (e, index) => {
    if (e.button !== 0 || !e.isPrimary) return;
    const handle = e.currentTarget;
    const row = handle.closest("li");
    const list = row.parentElement;
    const scroll = list.closest(".pq-scroll,.activity-scroll");
    const panel = list.closest(".studio-drawer");
    const start = e.clientY;
    const grab = start - row.getBoundingClientRect().top;
    const height = row.offsetHeight;
    const pointer = e.pointerId;
    let frame, ghost, y = start, target = index;
    cleanup.current?.();
    list.setPointerCapture(pointer);
    function reset() {
      cancelAnimationFrame(frame);
      if (list.hasPointerCapture(pointer)) list.releasePointerCapture(pointer);
      ghost?.remove();
      list.querySelectorAll("[data-shift]").forEach(el => {
        delete el.dataset.shift;
        el.style.removeProperty("--shift");
      });
      row.removeAttribute("data-drag");
      list.removeEventListener("pointermove", move);
      list.removeEventListener("pointerup", finish);
      list.removeEventListener("pointercancel", reset);
      window.removeEventListener("blur", reset);
      list.removeEventListener("lostpointercapture", reset);
      document.removeEventListener("keydown", escape);
      cleanup.current = null;
    }
    function escape(event) {
      if (event.key === "Escape") { event.preventDefault(); reset(); }
    }
    function finish(event) {
      y = event.clientY;
      if (ghost) { cancelAnimationFrame(frame); draw(true); }
      reset();
      if (target !== index) player.moveQueue(lane,index,target,rows[index].queueItemId);
    }
    function draw(dropping = false) {
      const rect = scroll.getBoundingClientRect();
      const top = list.getBoundingClientRect().top;
      const step = Math.min(14,Math.max(-14,y < rect.top+42 ? (y-rect.top-42)/3 : Math.max(0,y-rect.bottom+42)/3));
      if (step && !dropping) scroll.scrollTop += step;
      target = Math.max(0,Math.min(rows.length-1, Math.round((y-grab-top)/height)));
      const localY = y-grab-panel.getBoundingClientRect().top;
      ghost.style.transform = "translateY("+localY+"px) scale(1.02)";
      for (const node of list.children) {
        const i = Number(node.dataset.index);
        const shift = i > index && i <= target ? -height : i < index && i >= target ? height : 0;
        const value = i === target ? (target > index ? "after" : "before") : shift ? "shift" : "none";
        if (node.dataset.shift !== value) {
          node.dataset.shift = value;
          node.style.setProperty("--shift", shift+"px");
        }
      }
      if (!dropping) frame = requestAnimationFrame(() => draw());
    }
    function move(event) {
      y = event.clientY;
      if (ghost || Math.abs(y-start) < 6) return;
      ghost = row.cloneNode(true);
      ghost.style.opacity = "1";
      ghost.classList.add("pq-ghost");
      ghost.setAttribute("aria-hidden","true");
      ghost.inert = true;
      ghost.style.width = row.offsetWidth+"px";
      ghost.style.left = row.getBoundingClientRect().left-panel.getBoundingClientRect().left+"px";
      panel.appendChild(ghost);
      row.dataset.drag = "true";
      draw();
    }
    cleanup.current = reset;
    list.addEventListener("pointermove",move);
    list.addEventListener("pointerup",finish);
    list.addEventListener("pointercancel",reset);
    window.addEventListener("blur",reset);
    list.addEventListener("lostpointercapture",reset);
    document.addEventListener("keydown",escape);
  };
}
