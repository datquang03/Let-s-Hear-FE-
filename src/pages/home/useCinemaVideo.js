import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import usePlaybackAccess from "../../contexts/usePlaybackAccess";
import { registerAudioSource, requestAudioFocus } from "../../contexts/audioFocus";

export const videoId = "i1MXYDkXZAE";
let apiReady;

function loadApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!apiReady) {
    apiReady = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      /** @type {Window & {onYouTubeIframeAPIReady?: () => void}} */
      const callbacks = window;
      const previous = callbacks.onYouTubeIframeAPIReady;
      const timer = setTimeout(fail, 14000);
      function finish() {
        clearTimeout(timer);
        callbacks.onYouTubeIframeAPIReady = previous;
        script.onerror = null;
      }
      function fail() {
        finish();
        script.remove();
        apiReady = null;
        reject(new Error("YouTube API unavailable"));
      }
      callbacks.onYouTubeIframeAPIReady = () => {
        finish();
        resolve(window.YT);
        previous?.();
      };
      script.src = "https://www.youtube.com/iframe_api";
      script.onerror = fail;
      document.head.append(script);
    });
  }
  return apiReady;
}

export default function useCinemaVideo(host, mode, dispatch) {
  const hasFocus = useRef(false);
  function claimFocus() {
    if (hasFocus.current) return;
    hasFocus.current = true;
    requestAudioFocus("cinema");
  }
  const player = useRef(null);
  const [attempt, retry] = useState(0);
  const [status, setStatus] = useState("loading");
  const [systemVolume, setSystemVolume] = useState(false);
  const volumeCheck = useRef(null);
  const [media, setMedia] = useState({ muted: true, playing: false, volume: 0, time: 0, buffer: 0, duration: 0, rates: [], rate: 1 });
  const hidden = mode === "CLOSED" || mode === "HERO_DEFAULT";
  const ready = status === "ready" || status === "blocked";
  const starting = useRef(false);
  useLayoutEffect(() => {
    const p = player.current;
    if (!p || !ready) return;
    if (hidden) {
      starting.current = false;
      p.pauseVideo();
      p.mute();
    } else if (!starting.current && !document.hidden) {
      starting.current = true;
      p.playVideo();
    }
  }, [hidden, ready]);

  // Native YouTube controls can also change audio focus.
  const sync = useEffectEvent(() => {
    const p = player.current;
    if (!p) return;
    const playing = p.getPlayerState() === 1;
    const muted = p.isMuted();
    const volume = p.getVolume();
    if (volumeCheck.current && performance.now() > volumeCheck.current.after) {
      setSystemVolume(volume !== volumeCheck.current.level);
      volumeCheck.current = null;
    }
    if (hidden || document.hidden) {
      if (playing) p.pauseVideo();
      if (hidden && !muted) p.mute();
      return;
    }
    if (!muted && volume > 0 && playing) {
      claimFocus();
      if (mode === "HERO_IMMERSIVE") dispatch("expand");
    }
    setMedia({ playing, muted, volume, time: p.getCurrentTime() || 0,
      buffer: p.getVideoLoadedFraction?.() || 0, duration: p.getDuration() || 0, rates: p.getAvailablePlaybackRates() || [], rate: p.getPlaybackRate() });
  });

  const canStart = useEffectEvent(() => !hidden && !document.hidden);
  const moving = useEffectEvent(() => mode === "CINEMA_EXPANDED" || mode === "FLOATING_PLAYER");
  useEffect(() => {
    const node = host.current;
    let instance;
    let disposed = false;
    let visible = false;
    let poll;
    let timeout;
    let offscreen;
    let failed = false;
    function fail() {
      if (disposed) return;
      failed = true;
      starting.current = false;
      clearTimeout(timeout);
      clearInterval(poll);
      player.current?.pauseVideo();
      player.current = null;
      setStatus("error");
    }
    function visibility() {
      const p = player.current;
      if (!p) return;
      if (!visible || !canStart()) {
        if ([1, 3].includes(p.getPlayerState())) p.pauseVideo();
      }
    }
    function musicStarted() {
      hasFocus.current = false;
      player.current?.mute();
      player.current?.pauseVideo();
    }
    const observer = new IntersectionObserver(([entry]) => {
      clearTimeout(offscreen);
      visible = entry.intersectionRatio > 0;
      // A fast scroll can move the video off screen before its floating transition starts.
      if (!visible && moving() && node.getClientRects().length) offscreen = setTimeout(visibility, 720);
      else visibility();
    }, { threshold: [0, .01, .5] });
    observer.observe(node);
    document.addEventListener("visibilitychange", visibility);
    const unregister = registerAudioSource("cinema", musicStarted);
    loadApi().then(YT => {
      if (disposed) return;
      const target = document.createElement("div");
      node.replaceChildren(target);
      timeout = setTimeout(fail, 18000);
      instance = new YT.Player(target, {
        width: "100%", height: "100%", videoId,
        playerVars: { playsinline: 1, controls: 0, origin: location.origin, autoplay: 0 },
        events: {
          onReady({ target: p }) {
            if (disposed || failed) return;
            clearTimeout(timeout);
            player.current = p;
            p.mute();
            setStatus("ready");
            visibility();
            sync();
            poll = setInterval(() => { if (canStart() && visible) sync(); }, 500);
          },
          onStateChange({ data }) {
            if (disposed) return;
            if (data === 1 && !moving() && !node.getClientRects().length) player.current?.pauseVideo();
            sync();
          },
          onPlaybackRateChange: () => { if (!disposed) sync(); },
          onAutoplayBlocked: () => { if (!disposed && !failed) setStatus("blocked"); },
          onError: fail,
        },
      });
    }).catch(fail);
    return () => {
      disposed = true;
      clearTimeout(offscreen);
      clearTimeout(timeout);
      clearInterval(poll);
      observer.disconnect();
      unregister();
      document.removeEventListener("visibilitychange", visibility);
      player.current = null;
      instance?.destroy();
      node.replaceChildren();
    };
  }, [attempt, host]);

  const requirePlayback = usePlaybackAccess(() => player.current?.mute());

  function sound(volume) {
    const p = player.current;
    if (!p) return;
    if (volume === 0) {
      p.mute();
      return;
    }
    if (!requirePlayback()) return;
    claimFocus();
    if (volume !== undefined) volumeCheck.current = { level: volume, after: performance.now() + 900 };
    p.setVolume(volume ?? (p.getVolume() || 65));
    p.unMute();
  }

  return {
    status, media, systemVolume, ready,
    retry() { setStatus("loading"); retry(n => n + 1); },
    play() {
      const p = player.current;
      if (!p) return;
      if (!p.isMuted()) claimFocus();
      p.playVideo();
    },
    pause() { player.current?.pauseVideo(); },
    sound,
    close() { player.current?.pauseVideo(); player.current?.mute(); },
    seek(seconds) {
      const p = player.current;
      if (p) p.seekTo(Math.max(0, Math.min(p.getDuration(), seconds)), true);
    },
    time() { return player.current?.getCurrentTime() || 0; },
    speed(rate) { player.current?.setPlaybackRate(rate); },
  };
}
