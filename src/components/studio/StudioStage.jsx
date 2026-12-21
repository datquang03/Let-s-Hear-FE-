import { createLiquidSilk } from "./liquidSilk";
import { createSoundRibbon } from "./soundRibbon";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import AlbumCover from "../AlbumCover";
import { getMediaUrl } from "../../utils/mediaUrl";

function smoothLight(level, intensity, dt, attack = 1 / 4.5, release = 1 / 1.85) {
  const target = Math.max(0, Math.min(1, intensity));
  const rate = 1 / (target > level ? attack : release);
  return level + (target - level) * (1 - Math.exp(-dt * rate));
}

const empty = { bass: 0, mid: 0, treble: 0, rms: 0, transient: 0, spectrum: null, available: false };
const fallback = ["#9a72bc", "#bd766e", "#7e88ba", "#ab719b", "#709eac"];

function usePalette(url, id, useDominant) {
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
        const buckets = new Map();
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i + 1], b = data[i + 2];
          const key = (r >> 6) * 16 + (g >> 6) * 4 + (b >> 6);
          const group = buckets.get(key) ?? { channels: [0, 0, 0], weight: 0 };
          const factor = (.11 + (Math.max(r, g, b) - Math.min(r, g, b)) / 255) * data[i + 3] / 255;
          total[0] += r * factor;
          total[1] += g * factor;
          total[2] += b * factor;
          weight += factor;
          group.channels[0] += r * factor;
          group.channels[1] += g * factor;
          group.channels[2] += b * factor;
          group.weight += factor;
          buckets.set(key, group);
        }
        if (weight) {
          const dominant = [...buckets.values()].sort((a, b) => b.weight - a.weight)[0];
          const tone = (channels, sum) => "#" + channels.map(value =>
            Math.round(56 + value / sum * .65).toString(16).padStart(2, "0")).join("");
          setPalette({ url, color: tone(total, weight), dominant: tone(dominant.channels, dominant.weight) });
        }
      } catch {
        // Cross-origin artwork still works as a blurred DOM image.
      }
    };
    image.src = url;
    return () => { image.onload = null; };
  }, [url]);
  const variant = Array.from(id).reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % fallback.length;
  if (!palette || palette.url !== url) return fallback[variant];
  return useDominant ? palette.dominant : palette.color;
}

export default function StudioStage({ song, previous, mode, playing, meter, onAnalysis, shellRef, direction }) {
  const host = useRef(null);
  const halo = useRef(null);
  const silk = useRef(null);
  const staticArt = mode === "orbit" || mode === "fluid";
  const orbits = useRef(null);
  // Enter Fluid with the same cover dimensions as the preceding mode.
  useLayoutEffect(() => {
    if (mode !== "fluid") host.current.dataset.coverMode = mode;
  }, [mode]);

  const lastSong = useRef(song._id);

  useLayoutEffect(() => {
    const changed = lastSong.current !== song._id;
    lastSong.current = song._id;
    if (!changed || !staticArt || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const fades = Array.from(host.current.querySelectorAll(".studio-stage__sleeve"), node =>
      node.animate({ opacity: node.classList.contains("is-past") ? [1, 0] : [0, 1] },
        { duration: 600, easing: "ease-in-out" }));
    return () => fades.forEach(fade => fade.cancel());
  }, [song._id, staticArt]);

  useEffect(() => {
    if (mode !== "orbit") return;
    const layer = orbits.current;
    function syncMotion() {
      for (const animation of layer.getAnimations({ subtree: true })) {
        if (animation.animationName !== "celestial-turn") continue;
        // Preserve the angle while drifting more slowly between songs.
        animation.updatePlaybackRate(playing ? 1 : .13);
        if (document.hidden) animation.pause();
        else animation.play();
      }
    }
    syncMotion();
    document.addEventListener("visibilitychange", syncMotion);
    return () => document.removeEventListener("visibilitychange", syncMotion);
  }, [mode, playing]);
  const webgl = useRef(null);
  const graphics = useRef(null);
  const renderControl = useRef(null);
  const artwork = getMediaUrl(song.coverImage);
  const color = usePalette(artwork, song._id, staticArt);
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
    let auroraFallback;
    const silkCanvas = silk.current;
    const silkContext = silkCanvas.getContext("2d");
    const flow = silkContext && createLiquidSilk(silkContext);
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
    const orbitLayer = orbits.current;
    const dock = shell?.querySelector(".studio-controls");
    let inFluid = false;
    let contextLost = false;

    function resize() {
      width = Math.max(1, element.clientWidth);
      height = Math.max(1, element.clientHeight);
      const dpr = Math.min(devicePixelRatio || 1, width < 480 ? 1.25 : 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      context?.setTransform(dpr, 0, 0, dpr, 0, 0);
      silkCanvas.width = canvas.width;
      silkCanvas.height = canvas.height;
      silkContext?.setTransform(dpr, 0, 0, dpr, 0, 0);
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
      for (let index = 0; index < barCount; index++) {
        const band = Math.floor(Math.exp((index / barCount) * Math.log(Math.max(2, maxBin))));
        const target = spectrum ? (spectrum[band] ?? 0) / 255 : 0;
        bars[index] += (target - bars[index]) * (1 - Math.exp(-dt * 14));
        const [cos, sin] = angles[index];
        const length = 2.5 + bars[index] * base * .097;
        context.strokeStyle = index % 3 === 0 ? "#f1cd82" : tint;
        context.beginPath();
        context.moveTo(centerX + cos * radius, centerY + sin * radius);
        context.lineTo(centerX + cos * (radius + length), centerY + sin * (radius + length));
        context.stroke();
      }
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
      const fluid = current.mode === "fluid" && !reduced.matches;
      const interval = fluid ? (current.playing ? 0 : 48) : compact || saver ? 31 : 0;
      if (last && now - last < interval) { frame = requestAnimationFrame(render); return; }
      const dt = last ? Math.min((now - last) / 1000, fluid ? .25 : .05) : .016;
      last = now;
      const isPure = current.mode === "pure" || reduced.matches;
      const orbit = current.mode === "orbit" && !isPure;
      const audio = isPure ? empty : (current.meter?.read(dt, fluid ? .92 : orbit ? .89 : .68) ?? empty);
      const available = !isPure && audio.available;
      if (available !== reported) {
        reported = available;
        onAnalysis(available);
      }
      if (fluid) {
        if (!inFluid) {
          dock?.style.removeProperty("--dock-mid");
          dock?.style.removeProperty("--dock-high");
          shell?.style.removeProperty("--studio-drive");
          inFluid = true;
        }
        if (width > 1 && height > 1) flow?.draw(current, width, height, dt, audio);
        frame = requestAnimationFrame(render);
        return;
      }
      inFluid = false;
      const ease = 1 - Math.exp(-dt * 12);
      x += ((isPure ? 0 : pointer.current.x) - x) * ease;
      y += ((isPure ? 0 : pointer.current.y) - y) * ease;
      const live = available && current.playing;
      const blend = isPure ? 1 : ease;
      if (orbit) {
        lastEnergy = smoothLight(lastEnergy, live ? audio.bass : 0, dt);
        mid = smoothLight(mid, live ? audio.mid * 1.6 : 0, dt);
        high = smoothLight(high, live ? audio.treble * 2 : 0, dt);
        orbitLayer.style.setProperty("--halo-alpha", (.22 + lastEnergy * .22).toFixed(3));
        orbitLayer.style.setProperty("--trail-alpha", (.52 + mid * .28).toFixed(3));
        orbitLayer.style.setProperty("--star-alpha", (.36 + high * .32).toFixed(3));
      } else {
        lastEnergy += ((live ? audio.bass * .68 + audio.rms * .38 : 0) - lastEnergy) * blend;
        mid += ((live ? audio.mid : 0) - mid) * blend;
        high += ((live ? audio.treble : 0) - high) * blend;
      }
      dock?.style.setProperty("--dock-mid", mid.toFixed(3));
      dock?.style.setProperty("--dock-high", high.toFixed(3));
      shell?.style.setProperty("--studio-drive", lastEnergy.toFixed(3));
      if (!orbit) {
        element.style.setProperty("--studio-tilt-x", (y * -3).toFixed(2) + "deg");
        element.style.setProperty("--studio-tilt-y", (x * 4).toFixed(2) + "deg");
        const pulse = Math.min(.025, audio.bass * .021 + audio.transient * .009);
        element.style.setProperty("--studio-pulse", (1 + pulse).toFixed(3));
      }
      const chosen = current.mode;
      const use3D = chosen === "liquid" && graphics.current && !contextLost;
      if (!isPure && !orbit && width > 1 && height > 1) {
        if (chosen === "liquid" && !use3D && context) {
          auroraFallback ??= createSoundRibbon(context);
          auroraFallback.draw(audio, current.color, width, height, x, y, dt, compact, saver);
        } else if (!use3D) drawHalo(audio, current.color, dt, chosen);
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
    renderControl.current = { resize, wake, tap() { flow?.tap(); wake(); } };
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
      renderControl.current?.tap();
    }} onPointerMove={(event) => {
      if (event.pointerType !== "mouse" || mode === "pure" || staticArt) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      pointer.current.x = 2 * (event.clientX - bounds.left) / bounds.width - 1;
      pointer.current.y = 2 * (event.clientY - bounds.top) / bounds.height - 1;
      renderControl.current?.wake();
    }} onPointerLeave={() => {
      pointer.current.x = pointer.current.y = 0;
      renderControl.current?.wake();
    }}>
    <div ref={orbits} className="celestial" aria-hidden="true">
      <div className="celestial-ring outer"><i className="celestial-trail"/></div>
      <div className="celestial-ring middle"><i/><i/><i/></div>
      <div className="celestial-ring inner"><i className="celestial-trail"/></div>
    </div>
    <div className="studio-stage__guides" aria-hidden="true"><i /><i /></div>
    <canvas ref={silk} className="studio-stage__silk" aria-hidden="true" />
    <canvas ref={halo} className="studio-stage__halo" aria-hidden="true" />
    <canvas ref={webgl} className="studio-stage__webgl" aria-hidden="true" />
    {wantsWebGL && glStatus === "fallback" && <span className="studio-stage__notice">Hiển thị phổ tần 2D vì WebGL không khả dụng.</span>}
    <div className="studio-stage__art" data-studio-flip-id="art" data-flip-id="studio-art" style={{ "--studio-direction": direction }}>
      {previous && <div key={`past:${previous}`} className="studio-stage__sleeve is-past" aria-hidden="true"><AlbumCover coverImage={previous} /></div>}
      <div className="studio-stage__sleeve" key={song._id}><AlbumCover coverImage={song.coverImage} /></div>
    </div>
  </div>;
}
