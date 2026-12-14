import { createSoundRibbon } from "./soundRibbon";
import { useEffect, useRef, useState } from "react";
import AlbumCover from "../AlbumCover";
import { getMediaUrl } from "../../utils/mediaUrl";

const empty = { bass: 0, mid: 0, treble: 0, rms: 0, transient: 0, spectrum: null, available: false };
const fallback = ["#9a72bc", "#bd766e", "#7e88ba", "#ab719b", "#709eac"];

function usePalette(url, id) {
  const [palette, setPalette] = useState(null);
  useEffect(() => {
    if (!url) return;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      try {
        const tile = document.createElement("canvas");
        tile.width = tile.height = 12;
        const canvas = tile.getContext("2d");
        canvas.drawImage(image, 0, 0, 12, 12);
        const data = canvas.getImageData(0, 0, 12, 12).data;
        const total = [0, 0, 0];
        let weight = 0;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i + 1], b = data[i + 2];
          const factor = (.11 + (Math.max(r, g, b) - Math.min(r, g, b)) / 255) * data[i + 3] / 255;
          total[0] += r * factor;
          total[1] += g * factor;
          total[2] += b * factor;
          weight += factor;
        }
        if (weight) setPalette({ url, color: "#" + total.map(value => Math.round(56 + value / weight * .65).toString(16).padStart(2, "0")).join("") });
      } catch {
        // Cross-origin artwork still works as a blurred DOM image.
      }
    };
    image.src = url;
    return () => { image.onload = null; };
  }, [url]);
  const variant = Array.from(id).reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % fallback.length;
  return palette && palette.url === url ? palette.color : fallback[variant];
}

export function StudioAtmosphere({ artwork, previous }) {
  return <div className="studio-atmosphere" aria-hidden="true">
    {previous && previous !== artwork && <img className="studio-atmosphere__past" key={`past:${previous}`} src={previous} alt="" onError={hide} />}
    {artwork && <img className="studio-atmosphere__art" key={artwork} src={artwork} alt="" onError={hide} />}
    <div className="studio-atmosphere__mesh" /><div className="studio-atmosphere__grain" />
  </div>;
}

function hide(event) { event.currentTarget.hidden = true; }

export default function StudioStage({ song, previous, mode, playing, meter, onAnalysis, shellRef, direction }) {
  const host = useRef(null);
  const halo = useRef(null);
  const webgl = useRef(null);
  const graphics = useRef(null);
  const renderControl = useRef(null);
  const artwork = getMediaUrl(song.coverImage);
  const color = usePalette(artwork, song._id);
  const state = useRef({ playing, meter, mode, color, artwork });
  const [glStatus, setGlStatus] = useState("idle");
  const pointer = useRef({ x: 0, y: 0 });

  useEffect(() => {
    state.current = { playing, meter, mode, color, artwork };
    const element = shellRef.current;
    element?.style.setProperty("--studio-ink", color);
    renderControl.current?.wake();
  }, [playing, meter, mode, color, artwork, shellRef]);

  const wantsWebGL = mode === "liquid";
  useEffect(() => {
    if (!wantsWebGL || graphics.current) return;
    const canvas = webgl.current;
    let canceled = false;
    import("./studioGraphics").then(({ createStudioGraphics }) => {
      if (canceled) return;
      graphics.current = createStudioGraphics(canvas, () => renderControl.current?.wake());
      setGlStatus("ready");
      renderControl.current?.resize();
      renderControl.current?.wake();
    }).catch(() => { if (!canceled) setGlStatus("fallback"); });
    return () => { canceled = true; };
  }, [wantsWebGL]);

  useEffect(() => {
    const element = host.current;
    const canvas = halo.current;
    const canvas3d = webgl.current;
    const context = canvas.getContext("2d");
    const ribbon = context && createSoundRibbon(context);
    let averageFrame = 16.7, previousFrame = 0, saver = false;
    const shell = shellRef.current;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const barCount = 108;
    const bars = new Float32Array(barCount);
    const angles = Array.from({ length: barCount }, (_, i) => {
      const angle = i / barCount * Math.PI * 2;
      return [Math.cos(angle), Math.sin(angle)];
    });
    let width = 1, height = 1, frame = 0, last = 0, settle = 1.2, x = 0, y = 0;
    let reported = false;
    let lastEnergy = 0, mid = 0, high = 0;
    const dock = shell?.querySelector(".studio-controls");
    let contextLost = false;

    function resize() {
      width = Math.max(1, element.clientWidth);
      height = Math.max(1, element.clientHeight);
      const dpr = Math.min(devicePixelRatio || 1, width < 480 ? 1.25 : 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      context?.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!contextLost) graphics.current?.resize(width, height, dpr);
      wake();
    }

    function drawHalo(audio, tint, dt, modeName) {
      if (!context) return;
      context.clearRect(0, 0, width, height);
      const base = Math.min(width, height);
      const centerX = width * .5 + x * 4;
      const centerY = height * .5 + y * 4;
      const radius = base * (.378 + (audio.sub ?? 0) * .019);
      const opacity = modeName === "halo" ? .75 : .43;
      context.lineWidth = 1;
      context.strokeStyle = tint;
      for (let ring = 0; ring < 3; ring++) {
        context.globalAlpha = .27 - ring * .067;
        context.beginPath();
        context.arc(centerX, centerY, radius * (1 + ring * .1), 0, Math.PI * 2);
        context.stroke();
      }
      if (audio.transient > .015) {
        context.globalAlpha = Math.min(.34, audio.transient * .63);
        context.beginPath();
        context.arc(centerX, centerY, radius * (1.22 + (.7 - audio.transient) * .16), 0, Math.PI * 2);
        context.stroke();
      }
      context.globalAlpha = opacity;
      context.lineWidth = base < 420 ? 1.35 : 1.7;
      const spectrum = audio.spectrum;
      const maxBin = Math.round(Math.min(spectrum?.length ?? 0, audio.hzPerBin ? 16000 / audio.hzPerBin : 680));
      if (modeName === "orbit") context.beginPath();
      for (let index = 0; index < barCount; index++) {
        const band = Math.floor(Math.exp((index / barCount) * Math.log(Math.max(2, maxBin))));
        const target = spectrum ? (spectrum[band] ?? 0) / 255 : 0;
        bars[index] += (target - bars[index]) * (1 - Math.exp(-dt * 14));
        const [cos, sin] = angles[index];
        const length = 2.5 + bars[index] * base * .097;
        if (modeName === "orbit") {
          const px = centerX + cos * (radius + length);
          const py = centerY + sin * (radius + length) * .92;
          if (index === 0) context.moveTo(px, py); else context.lineTo(px, py);
          continue;
        }
        context.strokeStyle = index % 3 === 0 ? "#f1cd82" : tint;
        context.beginPath();
        context.moveTo(centerX + cos * radius, centerY + sin * radius);
        context.lineTo(centerX + cos * (radius + length), centerY + sin * (radius + length));
        context.stroke();
      }
      if (modeName === "orbit") { context.closePath(); context.stroke(); }
      context.globalAlpha = 1;
    }

    function render(now) {
      frame = 0;
      if (document.hidden) return;
      const current = state.current;
      if (previousFrame && now - previousFrame < 100) averageFrame += ((now - previousFrame) - averageFrame) * .035;
      previousFrame = now;
      const compact = width < 520;
      if (averageFrame > 27) saver = true;
      else if (averageFrame < 20) saver = false;
      if (last && (compact || saver) && now - last < 31) { frame = requestAnimationFrame(render); return; }
      const dt = last ? Math.min((now - last) / 1000, .05) : .016;
      last = now;
      const isPure = current.mode === "pure" || reduced.matches;
      const audio = isPure ? empty : (current.meter?.read(dt) ?? empty);
      const available = !isPure && audio.available;
      if (available !== reported) {
        reported = available;
        onAnalysis(available);
      }
      const ease = 1 - Math.exp(-dt * 12);
      x += ((isPure ? 0 : pointer.current.x) - x) * ease;
      y += ((isPure ? 0 : pointer.current.y) - y) * ease;
      const live = available && current.playing;
      const blend = isPure ? 1 : ease;
      lastEnergy += ((live ? audio.bass * .68 + audio.rms * .38 : 0) - lastEnergy) * blend;
      mid += ((live ? audio.mid : 0) - mid) * blend;
      high += ((live ? audio.treble : 0) - high) * blend;
      dock?.style.setProperty("--dock-mid", mid.toFixed(3));
      dock?.style.setProperty("--dock-high", high.toFixed(3));
      shell?.style.setProperty("--studio-drive", lastEnergy.toFixed(3));
      element.style.setProperty("--studio-tilt-x", `${(y * -3).toFixed(2)}deg`);
      element.style.setProperty("--studio-tilt-y", `${(x * 4).toFixed(2)}deg`);
      element.style.setProperty("--studio-pulse", (1 + Math.min(.025, audio.bass * .021 + audio.transient * .009)).toFixed(3));
      const chosen = current.mode;
      const use3D = chosen === "liquid" && graphics.current && !contextLost;
      if (!isPure && width > 1 && height > 1) {
        if (chosen === "fluid" || (chosen === "liquid" && !use3D)) ribbon?.draw(audio, current.color, width, height, x, y, dt, compact, saver);
        else if (!use3D) drawHalo(audio, current.color, dt, chosen);
        else graphics.current.draw(chosen, audio, current.color, x, y, dt, current.playing, current.artwork);
      }
      settle -= dt;
      if (!isPure && (current.playing || settle > 0)) frame = requestAnimationFrame(render);
      else last = 0;
    }

    function wake() {
      settle = 1.4;
      if (!frame && !document.hidden) frame = requestAnimationFrame(render);
    }
    const lost = () => { contextLost = true; setGlStatus("fallback"); wake(); };
    const visibility = () => {
      if (document.hidden) { cancelAnimationFrame(frame); frame = 0; last = 0; }
      else wake();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    canvas3d.addEventListener("webglcontextlost", lost);
    document.addEventListener("visibilitychange", visibility);
    reduced.addEventListener("change", wake);
    renderControl.current = { resize, wake, tap(x, y) { ribbon?.tap(x, y); wake(); } };
    resize();
    return () => {
      observer.disconnect();
      canvas3d.removeEventListener("webglcontextlost", lost);
      document.removeEventListener("visibilitychange", visibility);
      reduced.removeEventListener("change", wake);
      cancelAnimationFrame(frame);
      graphics.current?.dispose();
      graphics.current = null;
      renderControl.current = null;
      shell?.style.removeProperty("--studio-drive");
      dock?.style.removeProperty("--dock-mid");
      dock?.style.removeProperty("--dock-high");
    };
  }, [onAnalysis, shellRef]);

  return <div ref={host} className="studio-stage" data-mode={mode} data-webgl={glStatus}
    onPointerDown={(event) => {
      if (event.pointerType !== "touch" || matchMedia("(prefers-reduced-motion: reduce)").matches || mode !== "fluid") return;
      const bounds = event.currentTarget.getBoundingClientRect();
      renderControl.current?.tap((event.clientX - bounds.left) / bounds.width, (event.clientY - bounds.top) / bounds.height);
    }} onPointerMove={(event) => {
      if (event.pointerType !== "mouse" || mode === "pure") return;
      const bounds = event.currentTarget.getBoundingClientRect();
      pointer.current.x = 2 * (event.clientX - bounds.left) / bounds.width - 1;
      pointer.current.y = 2 * (event.clientY - bounds.top) / bounds.height - 1;
      renderControl.current?.wake();
    }} onPointerLeave={() => {
      pointer.current.x = pointer.current.y = 0;
      renderControl.current?.wake();
    }}>
    <div className="studio-stage__guides" aria-hidden="true"><i /><i /></div>
    <canvas ref={halo} className="studio-stage__halo" aria-hidden="true" />
    <canvas ref={webgl} className="studio-stage__webgl" aria-hidden="true" />
    {wantsWebGL && glStatus === "fallback" && <span className="studio-stage__notice">Hiển thị phổ tần 2D vì WebGL không khả dụng.</span>}
    <div className="studio-stage__art" data-studio-flip-id="art" data-flip-id="studio-art" style={{ "--studio-direction": direction }}>
      {previous && <div key={`past:${previous}`} className="studio-stage__sleeve is-past" aria-hidden="true"><AlbumCover coverImage={previous} /></div>}
      <div className="studio-stage__sleeve" key={song._id}><AlbumCover coverImage={song.coverImage} /></div>
    </div>
  </div>;
}
