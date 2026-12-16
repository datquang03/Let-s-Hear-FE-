import { useEffect, useState } from "react";

const cache = new Map();
const bands = ["bass", "mid", "treble", "rms"];
const rgb = channels => "rgb(" + channels.map(Math.round).join(" ") + ")";

// Rank small RGB buckets by area, then select a contrasting secondary and a vivid accent.
function sample(image) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 48;
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0, 48, 48);
  const pixels = context.getImageData(0, 0, 48, 48).data;
  const buckets = new Map();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    const key = (pixels[i] >> 5) * 64 + (pixels[i + 1] >> 5) * 8 + (pixels[i + 2] >> 5);
    const bucket = buckets.get(key) ?? { count: 0, sum: [0, 0, 0] };
    bucket.count++;
    for (let c = 0; c < 3; c++) bucket.sum[c] += pixels[i + c];
    buckets.set(key, bucket);
  }
  if (!buckets.size) return {};
  const colors = Array.from(buckets.values(), ({ count, sum }) => ({
    count, value: sum.map(n => n / count),
  })).sort((a, b) => b.count - a.count);
  const dominant = colors[0].value;
  const best = score => colors.reduce((a, b) => score(a) >= score(b) ? a : b).value;
  const secondary = best(({ count, value }) => Math.sqrt(count) * Math.hypot(...value.map((n, i) => n - dominant[i])));
  const accent = best(({ count, value }) => Math.pow(count, .24) * (Math.max(...value) - Math.min(...value)));
  return { "--art-main": rgb(dominant), "--art-side": rgb(secondary), "--art-accent": rgb(accent) };
}

export function usePalette(url) {
  const [palette, setPalette] = useState(null);
  useEffect(() => {
    if (!url || cache.has(url)) return;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      try {
        const colors = sample(image);
        if (cache.size >= 64) cache.delete(cache.keys().next().value);
        cache.set(url, colors);
        setPalette({ url, colors });
      } catch {
        // Remote artwork can still be displayed when canvas access is denied.
      }
    };
    image.src = url;
    return () => { image.onload = null; };
  }, [url]);
  return palette && palette.url === url ? palette.colors : cache.get(url);
}

export function useSongAtmosphere(hero, playing, studioRef) {
  useEffect(() => {
    const node = hero.current;
    if (!node) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame, last = 0, visible = false, meter;
    const studio = studioRef.current;
    const dialog = studio?.dialog;
    const spectrum = node.querySelectorAll(".inside-spectrum i");
    function draw(now) {
      if (now - last >= 32) {
        const signal = meter.read(Math.min(.08, (now - last) / 1000));
        last = now;
        for (const band of bands) {
          node.style.setProperty("--" + band, signal[band].toFixed(3));
        }
        if (node.dataset.analysis !== String(signal.available)) node.dataset.analysis = String(signal.available);
        if (signal.available) spectrum.forEach(bar => {
          bar.style.scale = "1 " + Math.min(1, .1 + signal[bar.dataset.band] * 1.4);
        });
      }
      frame = requestAnimationFrame(draw);
    }
    function sync() {
      cancelAnimationFrame(frame);
      const awake = visible && !motion.matches && !document.hidden && !dialog?.open;
      node.dataset.awake = String(awake);
      if (awake && playing && studio) {
        meter = studio.getMeter();
        meter.activate();
        frame = requestAnimationFrame(draw);
      } else {
        if (!dialog?.open) meter?.deactivate();
        node.dataset.analysis = "false";
        for (const band of bands) node.style.removeProperty("--" + band);
      }
    }
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    observer.observe(node);
    const modal = new MutationObserver(sync);
    if (dialog) modal.observe(dialog, { attributes: true, attributeFilter: ["open"] });
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    return () => {
      visible = false;
      sync();
      observer.disconnect();
      modal.disconnect();
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
    };
  }, [hero, playing, studioRef]);
}
