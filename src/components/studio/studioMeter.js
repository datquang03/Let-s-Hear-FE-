import { smoothStudioBands } from "./studioBands";
import { createDecodedStudioMeter } from "./decodedStudioMeter";

let currentSignal;
export function studioSignal(){return currentSignal;}
export function studioEnergy(){
  return currentSignal?.available ? Math.min(1,currentSignal.rms*3+currentSignal.bass*.5) : 0;
}
export function createStudioMeter(element) {
  const Context = window.AudioContext ?? window.webkitAudioContext;
  const capture = element.captureStream ?? element.mozCaptureStream;
  const signal = { bass: 0, mid: 0, treble: 0, rms: 0, transient: 0, spectrum: null, waveform: null, available: false };
  currentSignal=signal;
  if (!Context) return { read: () => signal, activate() {}, deactivate() {}, dispose() {} };

  if (!capture) return createDecodedStudioMeter(element, Context, signal);

  // Capture a copy of the media output. The original element still plays directly.
  // In particular, a CORS failure must never route the audible signal into a silent graph.
  let context;
  let analyser;
  let stream;
  let connection;
  let sourceUrl;
  let capturedTrack;
  let enabled = false;
  let previousBass = 0;
  let baseline = 0;
  let quietFor = 0;
  let hadSignal = false;
  let cooldown = 0;
  let spectrum;
  let waveform;
  let frequencies;

  function firstBin(hz) {
    return Math.max(1, Math.min(analyser.frequencyBinCount, Math.ceil(hz * analyser.fftSize / context.sampleRate)));
  }

  function ready() {
    const track = stream?.getAudioTracks().find(item => item.readyState === "live");
    if (track === capturedTrack) return;
    connection?.disconnect();
    connection = undefined;
    capturedTrack = track;
    if (!track) return;
    try {
      connection = context.createMediaStreamSource(new MediaStream([track]));
      connection.connect(analyser);
      quietFor = 0;
    } catch {
      connection = undefined;
    }
  }

  function releaseCapture() {
    connection?.disconnect();
    connection = undefined;
    capturedTrack = undefined;
    stream?.removeEventListener("addtrack", ready);
    stream?.removeEventListener("removetrack", ready);
    stream?.getTracks().forEach(track => track.stop());
    stream = undefined;
    sourceUrl = undefined;
    hadSignal = false;
    quietFor = 0;
  }

  function sync() {
    if (!enabled || !context || !element.currentSrc || element.readyState < 2) return;
    if (sourceUrl !== element.currentSrc) {
      releaseCapture();
      sourceUrl = element.currentSrc;
      try {
        stream = capture.call(element);
        stream.addEventListener("addtrack", ready);
        stream.addEventListener("removetrack", ready);
      } catch {
        // Protected or cross-origin media can deny access to its captured stream.
      }
    }
    ready();
  }

  function activate() {
    try {
      if (!context) {
        context = new Context();
        analyser = context.createAnalyser();
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = .68;
        analyser.minDecibels = -88;
        analyser.maxDecibels = -23;
        spectrum = new Uint8Array(analyser.frequencyBinCount);
        waveform = new Uint8Array(analyser.fftSize);
        signal.hzPerBin = context.sampleRate / analyser.fftSize;
        frequencies = [20, 250, 4000, Math.min(20000, context.sampleRate / 2)].map(firstBin);
      }
      void context.resume().catch(() => {});
      if (enabled) return;
      enabled = true;
      element.addEventListener("loadeddata", sync);
      element.addEventListener("playing", sync);
      element.addEventListener("emptied", releaseCapture);
      sync();
    } catch {
      // The player is fully usable when Web Audio is unavailable.
    }
  }

  function deactivate() {
    enabled = false;
    element.removeEventListener("loadeddata", sync);
    element.removeEventListener("playing", sync);
    element.removeEventListener("emptied", releaseCapture);
    releaseCapture();
    signal.available = false;
    signal.spectrum = signal.waveform = null;
    signal.bass = signal.mid = signal.treble = signal.rms = signal.transient = 0;
    previousBass = baseline = quietFor = cooldown = 0;
    if (context?.state === "running") void context.suspend().catch(() => {});
  }

  function band(from, to) {
    let power = 0;
    for (let i = from; i < to; i++) power += (spectrum[i] / 255) ** 2;
    return Math.sqrt(power / Math.max(1, to - from));
  }

  function read(dt, smoothing = .68) {
    const listening = Boolean(enabled && !element.paused && !element.ended && !element.seeking && element.readyState >= 3 && connection && !capturedTrack?.muted && context.state === "running");
    let bass = 0;
    let mid = 0;
    let treble = 0;
    let rms = 0;
    if (listening) {
      if (analyser.smoothingTimeConstant !== smoothing) analyser.smoothingTimeConstant = smoothing;
      analyser.getByteFrequencyData(spectrum);
      analyser.getByteTimeDomainData(waveform);
      bass = band(frequencies[0], frequencies[1]);
      mid = band(frequencies[1], frequencies[2]);
      treble = band(frequencies[2], frequencies[3]);
      for (let i = 0; i < waveform.length; i += 2) rms += ((waveform[i] - 128) / 128) ** 2;
      rms = Math.sqrt(rms / (waveform.length / 2));
      const nonSilent = rms > .001 || bass > .015 || mid > .015 || treble > .015;
      hadSignal ||= nonSilent;
      quietFor = nonSilent ? 0 : quietFor + dt;
      signal.available = hadSignal && quietFor < 1.5;
    } else if (!element.paused || !connection) {
      signal.available = false;
    }
    signal.spectrum = listening && signal.available ? spectrum : null;
    signal.waveform = listening && signal.available ? waveform : null;
    signal.bass += (bass - signal.bass) * (1 - Math.exp(-dt * (bass > signal.bass ? 18 : 8)));
    signal.mid += (mid - signal.mid) * (1 - Math.exp(-dt * 11));
    signal.treble += (treble - signal.treble) * (1 - Math.exp(-dt * 11));
    signal.rms += (rms - signal.rms) * (1 - Math.exp(-dt * 10));
    baseline += (bass - baseline) * (1 - Math.exp(-dt * 3));
    cooldown -= dt;
    signal.transient *= Math.exp(-dt * 6);
    if (listening && cooldown <= 0 && bass > .26 && bass > baseline + .09 && bass - previousBass > .025) {
      signal.transient = Math.min(.7, bass - baseline);
      cooldown = .22;
    }
    previousBass = bass;
    smoothStudioBands(signal, dt);
    return signal;
  }

  return { activate, deactivate, read, dispose() {
    deactivate();
    if (context && context.state !== "closed") void context.close().catch(() => {});
    context = analyser = undefined;
  } };
}
