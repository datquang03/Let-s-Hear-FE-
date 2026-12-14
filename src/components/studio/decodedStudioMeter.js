import { smoothStudioBands } from "./studioBands";
const SIZE = 2048;
const MAX_BYTES = 20 * 1024 * 1024;
const reverse = Uint16Array.from({ length: SIZE }, (_, value) => {
  let result = 0;
  for (let bit = SIZE; bit > 1; bit >>= 1) {
    result = (result << 1) | (value & 1);
    value >>= 1;
  }
  return result;
});
const windowWeights = Float32Array.from({ length: SIZE }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / SIZE));

export function createDecodedStudioMeter(element, Context, signal) {
  const real = new Float32Array(SIZE);
  const imag = new Float32Array(SIZE);
  const spectrum = new Uint8Array(SIZE / 2);
  const waveform = new Uint8Array(SIZE);
  let context, controller, samples, sampleRate, url;
  let enabled = false;

  function reset() {
    controller?.abort();
    controller = samples = url = undefined;
  }

  async function load() {
    const source = element.currentSrc;
    if (!enabled || !source || source === url || !Number.isFinite(element.duration) || element.duration <= 0 || element.duration > 600) return;
    reset();
    url = source;
    const request = new AbortController();
    controller = request;
    try {
      const response = await fetch(source, { signal: request.signal });
      if (!response.ok || !response.body || Number(response.headers.get("content-length")) > MAX_BYTES) {
        request.abort();
        return;
      }
      const reader = response.body.getReader();
      const chunks = [];
      let length = 0;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > MAX_BYTES) { await reader.cancel(); return; }
        chunks.push(value);
      }
      const bytes = new Uint8Array(length);
      let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
      if (request.signal.aborted) return;
      const buffer = await context.decodeAudioData(bytes.buffer);
      if (request.signal.aborted) return;
      samples = buffer.getChannelData(0);
      sampleRate = buffer.sampleRate;
      signal.hzPerBin = sampleRate / SIZE;
    } catch {
      // Analysis is optional. The original media element continues playing.
    }
  }

  return {
    activate() {
      if (!context) {
        try { context = new Context({ sampleRate: 22050 }); } catch {
          try { context = new Context(); } catch { return; }
        }
      }
      enabled = true;
      element.addEventListener("loadedmetadata", load);
      element.addEventListener("playing", load);
      element.addEventListener("emptied", reset);
      void load();
    },
    deactivate() {
      enabled = false;
      element.removeEventListener("loadedmetadata", load);
      element.removeEventListener("playing", load);
      element.removeEventListener("emptied", reset);
      reset();
      signal.available = false;
      signal.spectrum = signal.waveform = null;
      signal.bass = signal.mid = signal.treble = signal.rms = signal.transient = 0;
    },
    dispose() {
      this.deactivate();
      if (context && context.state !== "closed") void context.close().catch(() => {});
      context = undefined;
    },
    read(dt) {
      const active = enabled && samples && url === element.currentSrc && !element.paused && !element.ended && !element.seeking && element.readyState >= 3 && !element.muted;
      let rms = 0, bass = 0, mid = 0, treble = 0;
      if (active) {
        const start = Math.round(element.currentTime * sampleRate) - SIZE / 2;
        for (let i = 0; i < SIZE; i++) {
          const value = samples[start + i] ?? 0;
          waveform[i] = Math.max(0, Math.min(255, Math.round(128 + value * 127)));
          real[reverse[i]] = value * windowWeights[i];
          imag[i] = 0;
          rms += value * value;
        }
        for (let width = 2; width <= SIZE; width *= 2) {
          for (let k = 0; k < width / 2; k++) {
            const angle = -2 * Math.PI * k / width;
            const cos = Math.cos(angle), sin = Math.sin(angle);
            for (let i = k; i < SIZE; i += width) {
              const j = i + width / 2;
              const r = cos * real[j] - sin * imag[j];
              const v = sin * real[j] + cos * imag[j];
              real[j] = real[i] - r;
              imag[j] = imag[i] - v;
              real[i] += r;
              imag[i] += v;
            }
          }
        }
        let low = 0, middle = 0, high = 0;
        for (let i = 0; i < spectrum.length; i++) {
          const hz = i * signal.hzPerBin;
          const db = 20 * Math.log10(Math.hypot(real[i], imag[i]) * 4 / SIZE);
          const level = Math.max(0, Math.min(1, (db + 88) / 65));
          spectrum[i] = level * 255;
          if (hz >= 20 && hz < 250) { bass += level * level; low++; }
          else if (hz >= 250 && hz < 4000) { mid += level * level; middle++; }
          else if (hz >= 4000 && hz <= 20000) { treble += level * level; high++; }
        }
        bass = Math.sqrt(bass / Math.max(1, low));
        mid = Math.sqrt(mid / Math.max(1, middle));
        treble = Math.sqrt(treble / Math.max(1, high));
        rms = Math.sqrt(rms / SIZE);
      }
      const smoothing = 1 - Math.exp(-dt * 11);
      signal.bass += (bass - signal.bass) * smoothing;
      signal.mid += (mid - signal.mid) * smoothing;
      signal.treble += (treble - signal.treble) * smoothing;
      signal.rms += (rms - signal.rms) * smoothing;
      signal.available = Boolean(active);
      signal.spectrum = active ? spectrum : null;
      signal.waveform = active ? waveform : null;
      smoothStudioBands(signal, dt);
      return signal;
    },
  };
}
