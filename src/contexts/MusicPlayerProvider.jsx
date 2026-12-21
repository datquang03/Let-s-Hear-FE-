import { useCallback, useEffect, useRef, useState } from "react";
import { useSelector, useStore } from "react-redux";
import { useMatch, useNavigate } from "react-router-dom";
import usePlaybackAccess from "./usePlaybackAccess";
import { MusicPlayerContext } from "./musicPlayerContext";
import { registerAudioSource, requestAudioFocus } from "./audioFocus";
import api from "../services/api";
import songApi from "../services/songApi";
import { getMediaUrl } from "../utils/mediaUrl";

const selectAccountId = (state) => {
  const user = state.auth.currentUser;
  return user?._id ?? user?.id ?? null;
};

const getAccountId = (store) => selectAccountId(store.getState());
const FAVORITES_PAGE_SIZE = 100;

function supportsAnonymousCapture(source) {
  try {
    const url = new URL(source);
    return url.protocol === "https:" &&
      url.hostname.endsWith(".public.blob.vercel-storage.com") &&
      url.pathname.startsWith("/songs/");
  } catch {
    return false;
  }
}

function setTrackSource(element, source) {
  if (supportsAnonymousCapture(source)) element.crossOrigin = "anonymous";
  else element.removeAttribute("crossorigin");
  element.src = source;
}

export default function MusicPlayerProvider({ children }) {
  const requirePlayback = usePlaybackAccess();
  const detail = useMatch("/songs/:songId");
  const navigate = useNavigate();
  const store = useStore();
  const accountId = useSelector(selectAccountId);
  const shareListening = useSelector(state => state.auth.currentUser?.shareListening === true);
  const audio = useRef(null);
  const secondaryAudio = useRef(null);
  const activeSlot = useRef(0);
  const fadeTimer = useRef(null);
  const fadeIn = useRef(false);
  const targetVolume = useRef(.65);
  const crossfadeTimer = useRef(null);
  const crossfadeMix = useRef(null);
  const preloadedNext = useRef(null);
  const transitionPending = useRef(false);
  const finishTransition = useRef(null);
  const transitionVersion = useRef(0);
  const crossfade = useRef({ enabled: true, seconds: 5, gapless: true, motion: true });
  const [playbackSettings, setPlaybackSettings] = useState(crossfade.current);
  const applyPlaybackSettings = useCallback((next) => {
    const value = { ...crossfade.current, ...next, seconds: Math.max(0, Math.min(12, Number(next.seconds ?? crossfade.current.seconds))) };
    crossfade.current = value;
    setPlaybackSettings(value);
    try { localStorage.setItem(`letshear:playback:${accountId ?? "anonymous"}`, JSON.stringify(value)); } catch { /* storage may be unavailable */ }
  }, [accountId]);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(`letshear:playback:${accountId ?? "anonymous"}`) || "null");
      const value = { enabled: true, seconds: 5, gapless: true, motion: true, ...saved };
      crossfade.current = value;
      queueMicrotask(() => setPlaybackSettings(value));
    } catch { /* use defaults */ }
  }, [accountId]);
  const cancelFade = useCallback(() => {
    clearInterval(fadeTimer.current);
    fadeTimer.current = null;
    fadeIn.current = false;
    if (audio.current) audio.current.volume = targetVolume.current;
  }, []);
  const studioRef = useRef(null);
  const cancelCrossfade = useCallback(() => {
    clearInterval(crossfadeTimer.current);
    crossfadeTimer.current = null;
    if (crossfadeMix.current) {
      crossfadeMix.current.player.volume = targetVolume.current;
      crossfadeMix.current.next.volume = targetVolume.current;
    }
    crossfadeMix.current = null;
    transitionPending.current = false;
    finishTransition.current = null;
    transitionVersion.current += 1;
    if (secondaryAudio.current !== audio.current) secondaryAudio.current?.pause();
  }, []);
  const getAudioElement = useCallback(() => audio.current, []);
  useEffect(() => registerAudioSource("music", () => { audio.current?.pause(); secondaryAudio.current?.pause(); }), []);
  const queueRequest = useRef(null);
  const playbackVersion = useRef(0);
  const [song, setSong] = useState(null);
  const [queue, setQueue] = useState([]);
  const [playing, setPlaying] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [volume, setVolume] = useState(.65);
  const [muted, setMuted] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState("");
  const [listenStats, setListenStats] = useState({});
  const [loadedFavorites, setLoadedFavorites] = useState(null);
  const [favoriteChanges, setFavoriteChanges] = useState(() => new Map());
  const favoriteRequests = useRef(new Map());
  const listen = useRef(null);
  const listenRequests = useRef(null);

  const trackId = song?._id;
  const presenceQueue = useRef(Promise.resolve());
  useEffect(() => {
    if (!accountId || !shareListening || !playing || !trackId) return;
    const enqueue = task => {
      presenceQueue.current = presenceQueue.current.then(() => {
        if (getAccountId(store) === accountId) return task();
      }).catch(() => {});
    };
    const sync = () => {
      const player = audio.current;
      if (!player || player.paused) return;
      const position = player.currentTime;
      enqueue(() => api.put("/me/now-playing", { songId: trackId, position }, { timeout: 8000 }));
    };
    sync();
    const timer = setInterval(sync, 30000);
    return () => {
      clearInterval(timer);
      enqueue(() => api.delete("/me/now-playing", { timeout: 8000 }));
    };
  }, [accountId, playing, shareListening, store, trackId]);

  useEffect(() => () => cancelFade(), [cancelFade]);

  const stopTracking = useCallback(() => {
    listenRequests.current?.abort();
    listenRequests.current = null;
    listen.current = null;
  }, []);

  const cancelFavoriteRequests = useCallback(() => {
    favoriteRequests.current.forEach(({ controller }) => controller.abort());
    favoriteRequests.current.clear();
  }, []);

  const close = useCallback(() => {
    cancelFade();
    cancelCrossfade();
    listen.current = null;
    queueRequest.current?.abort();
    playbackVersion.current += 1;
    const player = audio.current;
    player.pause();
    player.removeAttribute("src");
    player.load();
    setSong(null);
    setQueue([]);
    setPlaying(false);
    setPosition(0);
    setDuration(0);
    setError("");
  }, [cancelFade, cancelCrossfade]);

  useEffect(() => {
    let accountId = getAccountId(store);
    const unsubscribe = store.subscribe(() => {
      const nextAccountId = getAccountId(store);
      if (nextAccountId === accountId) return;
      accountId = nextAccountId;
      stopTracking();
      cancelFavoriteRequests();
      close();
      setRepeat(false);
      setShuffle(false);
      setMuted(false);
      targetVolume.current = .65;
      setVolume(.65);
      setListenStats({});
      setLoadedFavorites(null);
      setFavoriteChanges(new Map());
    });
    return () => {
      unsubscribe();
      queueRequest.current?.abort();
      stopTracking();
      cancelFavoriteRequests();
    };
  }, [store, close, stopTracking, cancelFavoriteRequests]);

  useEffect(() => {
    if (!accountId) return;
    const controller = new AbortController();
    const { signal } = controller;

    async function loadFavorites() {
      const ids = new Set();
      let lastPage = 1;
      for (let page = 1; page <= lastPage && !signal.aborted; page += 1) {
        const { data, pagination } = await songApi.getMyFavorites({ page, limit: FAVORITES_PAGE_SIZE }, { signal });
        data.forEach((track) => ids.add(track._id));
        lastPage = pagination.pages;
        if (!signal.aborted) setLoadedFavorites({ accountId, ids: new Set(ids) });
      }
    }

    void loadFavorites().catch(() => {
      // Saving and removing still work when the existing favorites cannot be loaded.
    });
    return () => controller.abort();
  }, [accountId]);

  function isFavorite(songId, alreadySaved = false) {
    return favoriteChanges.get(songId) ?? (alreadySaved || (loadedFavorites?.accountId === accountId && loadedFavorites.ids.has(songId)));
  }

  function updateFavorite(songId, nextFavorite) {
    if (!getAccountId(store)) return Promise.resolve();
    const pending = favoriteRequests.current.get(songId);
    if (pending) return pending.promise;

    const controller = new AbortController();
    const request = nextFavorite ? songApi.addFavorite : songApi.removeFavorite;
    const promise = request(songId, { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setFavoriteChanges((previous) => new Map(previous).set(songId, data.isFavorite));
    }).finally(() => {
      if (favoriteRequests.current.get(songId)?.controller === controller) favoriteRequests.current.delete(songId);
    });
    favoriteRequests.current.set(songId, { controller, promise });
    return promise;
  }

  function beginListen(track) {
    const accountId = getAccountId(store);
    listen.current = null;
    if (!accountId) return;
    listenRequests.current ??= new AbortController();
    listen.current = {
      songId: track._id,
      accountId,
      playbackId: globalThis.crypto.randomUUID?.() ?? Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join(""),
      controller: listenRequests.current,
      seconds: 0,
      sample: null,
      attempts: 0,
      submitted: false,
    };
  }

  function trackProgress(player) {
    const session = listen.current;
    if (!session || session.accountId !== getAccountId(store) || player.paused || player.seeking || !session.sample) return;
    const now = performance.now();
    const position = player.currentTime;
    const elapsed = (now - session.sample.at) / 1000;
    const delta = position - session.sample.position;
    if (delta > 0) {
      session.seconds += Math.min(elapsed, delta / Math.max(player.playbackRate, .1));
    }
    session.sample = { at: now, position };
    if (session.seconds < 30 || session.submitted) return;
    session.submitted = true;
    void submitListen(session);
  }

  async function submitListen(session) {
    const { signal } = session.controller;
    if (signal.aborted) return;
    session.attempts += 1;
    try {
      const { data } = await songApi.recordSongListen(session.songId, {
        playbackId: session.playbackId,
        listenedDuration: Math.min(86400, session.seconds),
      }, { signal });
      if (signal.aborted) return;
      setListenStats((previous) => previous[session.songId]?.totalListens > data.totalListens
        ? previous
        : { ...previous, [session.songId]: data });
    } catch (error) {
      const status = error.response?.status;
      if (signal.aborted || session.attempts >= 4 || (status >= 400 && status < 500 && status !== 429)) return;
      const cancel = () => window.clearTimeout(timer);
      const timer = window.setTimeout(() => {
        signal.removeEventListener("abort", cancel);
        void submitListen(session);
      }, 2000 * session.attempts);
      signal.addEventListener("abort", cancel, { once: true });
    }
  }

  function pauseTracking() {
    if (listen.current) listen.current.sample = null;
  }

  function retryWithoutCapture(player) {
    if (!player.hasAttribute("crossorigin") || player.currentTime > 0 || !player.error) return false;
    const source = player.src;
    player.removeAttribute("crossorigin");
    player.src = source;
    void resume();
    return true;
  }

  async function resume() {
    if (!getAccountId(store)) return;
    const player = audio.current;
    const version = ++playbackVersion.current;
    setError("");
    try {
      await player.play();
    } catch (reason) {
      if (version === playbackVersion.current && reason.name !== "AbortError") {
        if (retryWithoutCapture(player)) return;
        setPlaying(false);
        setError("Không thể phát bài hát. Vui lòng thử lại.");
      }
    }
  }

  function ramp(player, end, ms, finish) {
    const initial = player.volume;
    const startAt = performance.now();
    clearInterval(fadeTimer.current);
    fadeTimer.current = setInterval(() => {
      const t = Math.min(1, (performance.now() - startAt) / ms);
      player.volume = Math.max(0, Math.min(1, initial + (end - initial) * t));
      if (t >= 1) {
        clearInterval(fadeTimer.current);
        fadeTimer.current = null;
        finish?.();
      }
    }, 16);
  }

  function start(track, onSwitch, requestedFadeMs) {
    if (!getAccountId(store)) return false;
    const player = audio.current;
    cancelCrossfade();
    const transition = ++transitionVersion.current;
    const next = secondaryAudio.current;
    const source = getMediaUrl(track.audioFile);
    const wasPreloaded = preloadedNext.current?.id === track._id && preloadedNext.current?.source === source && next.src === source;
    const durationMs = requestedFadeMs ?? (player.src && !player.paused && crossfade.current.enabled && crossfade.current.seconds > 0
      ? Math.min(800, crossfade.current.seconds * 1000) : 0);
    if (!source) return false;
    if (!wasPreloaded) {
      next.pause();
      next.removeAttribute("src");
      setTrackSource(next, source);
      next.load();
      preloadedNext.current = { id: track._id, source };
    }
    next.currentTime = 0;
    next.volume = durationMs ? 0 : targetVolume.current;
    let finished = false;
    const finish = () => {
      if (finished || transitionVersion.current !== transition) return;
      finished = true;
      clearInterval(crossfadeTimer.current);
      crossfadeTimer.current = null;
      crossfadeMix.current = null;
      transitionPending.current = false;
      finishTransition.current = null;
      player.pause(); player.removeAttribute("src"); player.load();
      audio.current = next; secondaryAudio.current = player;
      activeSlot.current = activeSlot.current === 0 ? 1 : 0;
      preloadedNext.current = null;
      beginListen(track); setSong(track); setPosition(next.currentTime || 0);
      setDuration(Number.isFinite(next.duration) ? next.duration : 0); setPlaying(true); onSwitch?.();
    };
    transitionPending.current = true;
    finishTransition.current = durationMs > 0 ? finish : null;
    // A host may allow playback but deny anonymous CORS access.
    // Retry on the incoming slot without interrupting the outgoing track.
    void next.play().catch(reason => {
      if (transitionVersion.current !== transition || reason.name === "AbortError" ||
          !next.error || !next.hasAttribute("crossorigin")) throw reason;
      next.removeAttribute("crossorigin");
      next.src = source;
      return next.play();
    }).then(() => {
      if (transitionVersion.current !== transition) return;
      if (!durationMs) return finish();
      const startAt = player.currentTime;
      const fadeSeconds = durationMs / 1000;
      crossfadeMix.current = { player, next, outgoing: 1, incoming: 0 };
      if (player.ended) { next.volume = targetVolume.current; finish(); return; }
      crossfadeTimer.current = setInterval(() => {
        if (player.ended) return finish();
        if (player.paused) return;
        const t = Math.min(1, Math.max(0, (player.currentTime - startAt) / fadeSeconds));
        const outgoing = Math.cos(t * Math.PI / 2);
        const incoming = Math.sin(t * Math.PI / 2);
        crossfadeMix.current = { player, next, outgoing, incoming };
        player.volume = targetVolume.current * outgoing;
        next.volume = targetVolume.current * incoming;
        if (t >= 1) { clearInterval(crossfadeTimer.current); crossfadeTimer.current = null; next.volume = targetVolume.current; finish(); }
      }, 16);
    }).catch((reason) => {
      if (transitionVersion.current !== transition) return;
      transitionPending.current = false;
      finishTransition.current = null;
      crossfadeMix.current = null;
      next.pause();
      next.volume = targetVolume.current;
      if (reason?.name === "AbortError") { next.currentTime = 0; return; }
      next.removeAttribute("src"); preloadedNext.current = null;
      if (requestedFadeMs !== undefined && player.paused && !player.ended) return;
      if (!player.paused && !player.ended) return;
      loadTrack(track); onSwitch?.();
    });
    return true;
  }

  function loadTrack(track) {
    cancelCrossfade();
    const player = audio.current;
    const source = getMediaUrl(track.audioFile);
    if (!source) return;
    beginListen(track);
    setSong(track);
    setPosition(0);
    setDuration(0);
    setPlaying(false);
    player.volume = fadeIn.current ? 0 : targetVolume.current;
    setTrackSource(player, source);
    void resume();
  }

  async function loadQueue(track, controller) {
    const options = { signal: controller.signal };
    const playable = (response) => response.data.filter((item) => item._id !== track._id && item.audioFile);
    try {
      let related = [];
      if (getAccountId(store)) {
        try {
          related = playable(await songApi.recommendations(20, options.signal));
        } catch {
          if (options.signal.aborted) return;
        }
      }
      if (!related.length && track.genre) {
        const response = await songApi.getSongsByGenre(track.genre, { limit: 20 }, options);
        related = playable(response);
      }
      if (!related.length && !controller.signal.aborted) {
        related = playable(await songApi.getAllSongs({ limit: 20 }, options));
      }
      if (!controller.signal.aborted) {
        const upcoming = shuffle ? related.sort(() => Math.random() - .5) : related;
        setQueue([track, ...upcoming]);
      }
    } catch {
      // Playback stays available if the catalog request fails.
    }
  }

  function playSong(track) {
    if (!track.audioFile || !requirePlayback()) return false;
    if (song?._id === track._id) {
      if (audio.current.paused) void toggle();
      return true;
    }
    queueRequest.current?.abort();
    const controller = new AbortController();
    queueRequest.current = controller;
    setQueue([track]);
    start(track);
    void loadQueue(track, controller);
    return true;
  }

  function toggle() {
    if (!requirePlayback()) return;
    cancelFade();
    if (audio.current.paused) {
      if (audio.current.ended && song) beginListen(song);
      if (transitionPending.current && secondaryAudio.current?.src && secondaryAudio.current.paused) {
        void secondaryAudio.current.play().catch(() => {});
      }
      return resume();
    }
    playbackVersion.current += 1;
    audio.current.pause();
    secondaryAudio.current?.pause();
  }

  const index = queue.findIndex((track) => track._id === song?._id);
  const hasNext = index >= 0 && index < queue.length - 1;

  useEffect(() => {
    const inactive = secondaryAudio.current;
    if (!inactive || transitionPending.current || crossfadeMix.current) return;
    const upcoming = index >= 0 ? queue[index + 1] : null;
    const source = upcoming?.audioFile ? getMediaUrl(upcoming.audioFile) : "";
    if (!source) {
      inactive.pause();
      inactive.removeAttribute("src");
      inactive.load();
      preloadedNext.current = null;
      return;
    }
    if (preloadedNext.current?.id === upcoming._id && preloadedNext.current?.source === source && inactive.src === source) return;
    inactive.pause();
    inactive.currentTime = 0;
    setTrackSource(inactive, source);
    inactive.preload = "auto";
    inactive.volume = targetVolume.current;
    inactive.load();
    preloadedNext.current = { id: upcoming._id, source };
  }, [song?._id, queue, index]);

  function maybeStartAutomaticCrossfade(player) {
    const settings = crossfade.current;
    if (!settings.enabled || settings.seconds <= 0 || repeat || !hasNext || transitionPending.current || crossfadeTimer.current) return;
    const upcoming = queue[index + 1];
    const nextAudio = secondaryAudio.current;
    if (!upcoming?.audioFile || !nextAudio || nextAudio.readyState < 2) return;
    const remaining = player.duration - player.currentTime;
    const nextDuration = Number.isFinite(nextAudio.duration) && nextAudio.duration > 0 ? nextAudio.duration : settings.seconds;
    const fadeSeconds = Math.min(settings.seconds, player.duration, nextDuration);
    if (!Number.isFinite(remaining) || remaining <= 0 || remaining > fadeSeconds || fadeSeconds <= 0) return;
    const durationMs = Math.min(fadeSeconds, remaining) * 1000;
    start(upcoming, () => {
      if (detail?.params.songId === song._id) navigate(`/songs/${encodeURIComponent(upcoming._id)}`);
    }, durationMs);
  }
  const hasPrevious = index > 0;

  function toggleShuffle() {
    const next = !shuffle;
    setShuffle(next);
    if (!next || !song) return;
    setQueue((currentQueue) => {
      const currentIndex = currentQueue.findIndex((track) => track._id === song._id);
      const currentTrack = currentIndex >= 0 ? currentQueue[currentIndex] : song;
      const upcoming = currentQueue.filter((track) => track._id !== song._id);
      for (let index = upcoming.length - 1; index > 0; index -= 1) {
        const swap = Math.floor(Math.random() * (index + 1));
        [upcoming[index], upcoming[swap]] = [upcoming[swap], upcoming[index]];
      }
      return [currentTrack, ...upcoming];
    });
  }

  function playCollection(tracks, id) {
    if (!requirePlayback()) return false;
    const playable = tracks.filter(({ audioFile }) => audioFile);
    const track = playable.find((item) => item._id === id) ?? playable[0];
    if (!track) return false;
    queueRequest.current?.abort();
    setQueue(playable);
    if (track._id === song?._id) {
      if (audio.current.paused) void toggle();
    } else start(track);
    return true;
  }

  function playFromQueue(id) {
    if (!requirePlayback()) return false;
    const track = queue.find((item) => item._id === id);
    if (!track?.audioFile) return false;
    if (id === song?._id) toggle();
    else start(track);
    return true;
  }

  function addToQueue(track) {
    if (!requirePlayback()) return null;
    if (!track?.audioFile || queue.some(item => item._id === track._id)) return false;
    setQueue(current => [...current, track]);
    return true;
  }

  function skip(direction) {
    if (!requirePlayback()) return;
    const track = index >= 0 ? queue[index + direction] : null;
    if (!track) return;
    start(track, () => {
      if (detail?.params.songId === song._id) navigate(`/songs/${encodeURIComponent(track._id)}`);
    });
  }

  function seek(seconds) {
    const player = audio.current;
    const length = Number.isFinite(player?.duration) ? player.duration : duration;
    if (!length || !player || !Number.isFinite(seconds)) return;
    cancelFade();
    if (transitionPending.current || crossfadeMix.current) cancelCrossfade();
    pauseTracking();
    player.currentTime = Math.max(0, Math.min(seconds, length));
    setPosition(player.currentTime);
    if (listen.current && !player.paused) listen.current.sample = { at: performance.now(), position: player.currentTime };
  }

  function changeVolume(level) {
    const nextVolume = Math.max(0, Math.min(1, Number(level)));
    if (!Number.isFinite(nextVolume)) return;

    // A fade timer otherwise keeps writing its old volume over the user's slider input.
    clearInterval(fadeTimer.current);
    fadeTimer.current = null;
    fadeIn.current = false;
    targetVolume.current = nextVolume;
    const mix = crossfadeMix.current;
    if (mix && crossfadeTimer.current) {
      mix.player.volume = targetVolume.current * mix.outgoing;
      mix.next.volume = targetVolume.current * mix.incoming;
    } else {
      if (audio.current) audio.current.volume = targetVolume.current;
      if (secondaryAudio.current && secondaryAudio.current !== audio.current) secondaryAudio.current.volume = targetVolume.current;
    }
    setVolume(nextVolume);
    setMuted(false);
  }

  function handlePlay({ currentTarget }) {
    if (currentTarget !== audio.current) return;
    if (!currentTarget.paused) requestAudioFocus("music");
    setPlaying(!currentTarget.paused);
  }

  function handlePause({ currentTarget }) {
    if (currentTarget !== audio.current) return;
    if (currentTarget.paused) cancelFade();
    pauseTracking();
    setPlaying(!currentTarget.paused);
  }

  return (
    <MusicPlayerContext.Provider value={{
      song, queue, playing, repeat, shuffle, volume, muted, position, duration, error, hasPrevious, hasNext, listenStats,
      playbackSettings, updatePlaybackSettings: applyPlaybackSettings,
      getAudioElement, studioRef, playSong, playCollection, playFromQueue, addToQueue, toggle, skip, seek, changeVolume, close,
      favoriteChanges, isFavorite, updateFavorite,
      toggleRepeat: () => { cancelFade(); setRepeat((current) => !current); },
      toggleShuffle,
      toggleMute: () => {
        if (volume === 0) changeVolume(.65);
        else setMuted((current) => !current);
      },
    }}>
      {children}
      <audio
        ref={node => { if (activeSlot.current === 0) audio.current = node; else secondaryAudio.current = node; }}
        muted={muted}
        preload="metadata"
        onPlay={handlePlay}
        onPlaying={({ currentTarget }) => {
          if (currentTarget !== audio.current) return;
          if (fadeIn.current) {
            fadeIn.current = false;
            ramp(currentTarget, targetVolume.current, 420, () => { currentTarget.volume = targetVolume.current; });
          }
          if (listen.current) listen.current.sample = { at: performance.now(), position: currentTarget.currentTime };
        }}
        onWaiting={(event) => { if (event.currentTarget === audio.current) pauseTracking(); }}
        onSeeking={(event) => { if (event.currentTarget === audio.current) pauseTracking(); }}
        onSeeked={({ currentTarget }) => {
          if (currentTarget !== audio.current) return;
          if (listen.current && !currentTarget.paused && currentTarget.readyState >= 3) {
            listen.current.sample = { at: performance.now(), position: currentTarget.currentTime };
          }
        }}
        onPause={handlePause}
        onTimeUpdate={({ currentTarget }) => {
          if (currentTarget !== audio.current) return;
          setPosition(currentTarget.currentTime);
          trackProgress(currentTarget);
          if (!document.hidden && !currentTarget.paused && !currentTarget.seeking) maybeStartAutomaticCrossfade(currentTarget);
        }}
        onDurationChange={(event) => {
          if (event.currentTarget !== audio.current) return;
          const length = event.currentTarget.duration;
          setDuration(Number.isFinite(length) && length > 0 ? length : 0);
        }}
        onEnded={(event) => {
          if (event.currentTarget !== audio.current || !event.currentTarget.ended) return;
          if (transitionPending.current) {
            if (crossfadeMix.current?.player === event.currentTarget) finishTransition.current?.();
            return;
          }
          cancelFade();
          setPlaying(false);
          if (repeat && song) {
            beginListen(song);
            event.currentTarget.currentTime = 0;
            void resume();
          } else if (hasNext) skip(1);
        }}
        onError={(event) => {
          const player = event.currentTarget;
          if (player !== audio.current) return;
          if (!player.hasAttribute("src") || !player.error || retryWithoutCapture(player)) return;
          setPlaying(false);
          setError("Không thể tải tệp âm thanh.");
        }}
      />
      <audio ref={node => { if (activeSlot.current === 1) audio.current = node; else secondaryAudio.current = node; }} muted={muted} preload="auto" aria-hidden="true"
        onPlay={handlePlay}
        onPlaying={({ currentTarget }) => {
          if (currentTarget !== audio.current) return;
          if (listen.current) listen.current.sample = { at: performance.now(), position: currentTarget.currentTime };
        }}
        onWaiting={({ currentTarget }) => { if (currentTarget === audio.current) pauseTracking(); }}
        onSeeking={({ currentTarget }) => { if (currentTarget === audio.current) pauseTracking(); }}
        onSeeked={({ currentTarget }) => {
          if (currentTarget === audio.current && listen.current && !currentTarget.paused && currentTarget.readyState >= 3) {
            listen.current.sample = { at: performance.now(), position: currentTarget.currentTime };
          }
        }}
        onPause={handlePause}
        onTimeUpdate={({ currentTarget }) => {
          if (currentTarget !== audio.current) return;
          setPosition(currentTarget.currentTime);
          trackProgress(currentTarget);
          if (!document.hidden && !currentTarget.paused && !currentTarget.seeking) maybeStartAutomaticCrossfade(currentTarget);
        }}
        onDurationChange={({ currentTarget }) => {
          if (currentTarget !== audio.current) return;
          const length = currentTarget.duration;
          setDuration(Number.isFinite(length) && length > 0 ? length : 0);
        }}
        onEnded={({ currentTarget }) => {
          if (currentTarget !== audio.current || !currentTarget.ended) return;
          if (transitionPending.current) {
            if (crossfadeMix.current?.player === currentTarget) finishTransition.current?.();
            return;
          }
          cancelFade(); setPlaying(false);
          if (repeat && song) { beginListen(song); currentTarget.currentTime = 0; void resume(); }
          else if (hasNext) skip(1);
        }}
        onError={({ currentTarget }) => {
          if (currentTarget !== audio.current || !currentTarget.hasAttribute("src") || !currentTarget.error || retryWithoutCapture(currentTarget)) return;
          setPlaying(false); setError("KhÃ´ng thá»ƒ táº£i tá»‡p Ã¢m thanh.");
        }} />
    </MusicPlayerContext.Provider>
  );
}
