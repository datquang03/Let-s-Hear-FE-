import {RecapSignals} from "../pages/PartyRecap";
import RoomSocialProvider from "./RoomSocialProvider";
import useRoom from "./useRoom";
import { roomPosition } from "./roomClock";
import { useSource, useOverlap } from "./useAudioPlan";
import { createMixer } from "./normalization";
import { createHistoryCache } from "../components/studio/historyData";
import { toast } from "sonner";
import { playbackApi } from "../services/playbackApi";
import { sessionSync } from "./sessionSync";
import { fromSnapshot, snapshotOf, token } from "./playbackContract";
import { advance, back, context, initial, insert, lanes, move, pack, peek, playable, shuffled, switchSmart, unpack, upcoming } from "./playback";
import useAutoplay from "./useAutoplay";
import { useCallback, useEffectEvent, useMemo, useEffect, useRef, useState } from "react";
import { useSelector, useStore } from "react-redux";
import { useMatch, useNavigate } from "react-router-dom";
import usePlaybackAccess from "./usePlaybackAccess";
import { createClock, MusicPlayerContext } from "./musicPlayerContext";
import { registerAudioSource, requestAudioFocus } from "./audioFocus";
import api from "../services/api";
import songApi from "../services/songApi";
import { getMediaUrl } from "../utils/mediaUrl";

const storageKey = id => "letshear:session:v1:" + id;
const selectAccountId = (state) => {
  const user = state.auth.currentUser;
  return user?._id ?? user?.id ?? null;
};

const getAccountId = (store) => selectAccountId(store.getState());
const FAVORITES_PAGE_SIZE = 100;

function supportsAnonymousCapture(source) {
  try {
    const url = new URL(source);
    return url.pathname.startsWith("/uploads/songs/") || url.protocol === "https:" &&
      (url.hostname.endsWith(".public.blob.vercel-storage.com") || url.origin === import.meta.env.VITE_R2_PUBLIC_ORIGIN) &&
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
  const firstSlot = useCallback(node => { if (!activeSlot.current) audio.current = node; else secondaryAudio.current = node; }, []);
  const secondSlot = useCallback(node => { if (activeSlot.current) audio.current = node; else secondaryAudio.current = node; }, []);
  const [mixer] = useState(createMixer);
  const targetVolume = useRef(.65);
  const crossfadeTimer = useRef(null);
  const crossfadeMix = useRef(null);
  const preloadedNext = useRef(null);
  const transitionPending = useRef(false);
  const finishTransition = useRef(null);
  const transitionVersion = useRef(0);
  const crossfade = useRef({ quality: "ORIGINAL", normalization: "TRACK", enabled: true, seconds: 5, gapless: true, motion: true });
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
      const value = { quality: "ORIGINAL", normalization: "TRACK", enabled: true, seconds: 5, gapless: true, motion: true, ...saved };
      crossfade.current = value;
      queueMicrotask(() => setPlaybackSettings(value));
    } catch { /* use defaults */ }
  }, [accountId]);
  const studioRef = useRef(null);
  const cancelCrossfade = useCallback(() => {
    clearInterval(crossfadeTimer.current);
    crossfadeTimer.current = null;
    if (crossfadeMix.current) {
      mixer.setVolume(crossfadeMix.current.player, targetVolume.current);
      mixer.setVolume(crossfadeMix.current.next, targetVolume.current);
    }
    crossfadeMix.current = null;
    transitionPending.current = false;
    finishTransition.current = null;
    transitionVersion.current += 1;
    if (secondaryAudio.current !== audio.current) secondaryAudio.current?.pause();
  }, [mixer]);
  const getAudioElement = useCallback(() => audio.current, []);
  useEffect(() => registerAudioSource("music", () => { audio.current?.pause(); secondaryAudio.current?.pause(); }), []);
  const [localState, setState] = useState(initial);
  const live = useRef(localState);
  const listening = useRoom(accountId);
  const { room, host, track } = listening;
  const state = useMemo(() => room ? {
    ...initial(), autoplayEnabled: false, owner: accountId,
    current: track ? { track, songId: track._id, queueItemId: room.queue[0]._id, source: { type: "SINGLE", name: "Nghe chung" } } : null
  } : localState, [room, track, accountId, localState]);
  const commit = useCallback(transform => {
    live.current = transform(live.current);
    setState(live.current);
  }, []);
  const [clock] = useState(createClock);
  const historyCache = useMemo(() => createHistoryCache(accountId), [accountId]);
  const restore = useRef(null);
  const restoreTime = useRef(null);
  const pendingEnd = useRef(false);
  const failures = useRef(0);
  const playbackVersion = useRef(0);
  const song = state.current?.track ?? null;
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [volume, setVolume] = useState(.65);
  const [muted, setMuted] = useState(false);

  const [duration, setDuration] = useState(0);
  const [error, setError] = useState("");
  const [listenStats, setListenStats] = useState({});
  const [loadedFavorites, setLoadedFavorites] = useState(null);
  const [favoriteChanges, setFavoriteChanges] = useState(() => new Map());
  const favoriteRequests = useRef(new Map());
  const listen = useRef(null);
  const listenRequests = useRef(null);

  const cloud = useRef(null);
  const refresh = useRef(null);
  const [syncStatus, setSyncStatus] = useState("ready");
  useAutoplay(state, commit);
  const trackId = song?._id;
  const queueId = state.current?.queueItemId;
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
    const timer = setInterval(sync, 50000);
    return () => {
      clearInterval(timer);
      enqueue(() => api.delete("/me/now-playing", { timeout: 8000 }));
    };
  }, [accountId, playing, shareListening, store, trackId, queueId]);

  useEffect(() => () => cancelCrossfade(), [cancelCrossfade]);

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
    cancelCrossfade();
    failures.current = 0;
    refresh.current?.abort();
    cloud.current?.stop();
    setSyncStatus("ready");
    listen.current = null;
    restore.current?.abort();
    restoreTime.current = null;
    pendingEnd.current = false;
    setBuffering(false);
    preloadedNext.current = null;
    secondaryAudio.current.removeAttribute("src");
    secondaryAudio.current.load();
    const owner = live.current.owner;
    if (owner) try { localStorage.removeItem(storageKey(owner)); } catch { /* unavailable */ }
    playbackVersion.current += 1;
    const player = audio.current;
    player.pause();
    player.removeAttribute("src");
    player.load();
    commit(initial);
    setPlaying(false);
    clock.set(0);
    setDuration(0);
    setError("");
  }, [clock, commit, cancelCrossfade]);

  useEffect(() => {
    let accountId = getAccountId(store);
    const unsubscribe = store.subscribe(() => {
      const nextAccountId = getAccountId(store);
      if (nextAccountId === accountId) return;
      if (accountId) {
        try { localStorage.removeItem(storageKey(accountId)); } catch { /* unavailable */ }
      }
      cloud.current?.dispose();
      accountId = nextAccountId;
      stopTracking();
      cancelFavoriteRequests();
      close();

      setMuted(false);
      targetVolume.current = .65;
      setVolume(.65);
      setListenStats({});
      setLoadedFavorites(null);
      setFavoriteChanges(new Map());
    });
    return () => {
      refresh.current?.abort();
      unsubscribe();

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
    const before = favoriteChanges.get(songId);
    setFavoriteChanges(previous => new Map(previous).set(songId, nextFavorite));
    const promise = request(songId, { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setFavoriteChanges((previous) => new Map(previous).set(songId, data.isFavorite));
    }).catch(error => {
      if (!controller.signal.aborted) setFavoriteChanges(previous => {
        const copy = new Map(previous);
        if (before === undefined) copy.delete(songId);
        else copy.set(songId, before);
        return copy;
      });
      throw error;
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
      }, status === 429 ? 60100 - Date.now() % 60000 : 2000 * session.attempts);
      signal.addEventListener("abort", cancel, { once: true });
    }
  }

  function pauseTracking() {
    if (listen.current) listen.current.sample = null;
  }

  const activeSource = useSource(trackId, playbackSettings, accountId);
  const personal = useRef(null);
  const roomItem = room?.queue[0]?._id;
  const activeRoom = room?._id;
  useEffect(() => () => mixer.dispose(), [mixer]);

  function synchronizeRoom() {
    const player = audio.current;
    if (!room || !song || !player.readyState || player.error) return;
    const target = roomPosition(room, player.duration);
    if (Math.abs(target - player.currentTime) > (room.playing && !room.forceSeek ? .75 : .05)) player.currentTime = target;
    if (!room.playing) player.pause();
    else if (player.paused && target < player.duration) void resume();
  }

  const applyRoom = useEffectEvent(() => {
    const player = audio.current;
    if (room && !personal.current) {
      personal.current = { accountId, time: restoreTime.current ?? player.currentTime, listen: listen.current };
      cloud.current?.stop();
      pendingEnd.current = false;
      refresh.current?.abort();
      restore.current?.abort();
    } else if (!personal.current) return;
    cancelCrossfade();
    playbackVersion.current++;
    player.pause();
    pauseTracking();
    player.removeAttribute("src");
    player.load();
    clock.set(0);
    restoreTime.current = null;
    setPlaying(false);
    setBuffering(false);
    setDuration(0);
    setError("");
    if (!room) {
      const saved = personal.current;
      personal.current = null;
      if (saved.accountId !== accountId || !song) return;
      listen.current = saved.listen;
      restoreTime.current = saved.time;
    } else if (song) beginListen(song);
    else listen.current = null;
    if (song) {
      mixer.setVolume(player, targetVolume.current);
      setTrackSource(player, getMediaUrl(activeSource?.audioFile ?? song.audioFile));
      player.load();
    }
  });
  const roomTrackId = room ? trackId : null;
  useEffect(() => { applyRoom(); }, [activeRoom, roomItem, roomTrackId, accountId]);
  const syncRoom = useEffectEvent(synchronizeRoom);
  useEffect(() => { if (room) syncRoom(); }, [room]);

  const switchSource = useEffectEvent(() => {
    const player = audio.current;
    if (!song || listen.current?.songId !== trackId || activeSource === undefined) return;
    const url = getMediaUrl(activeSource?.audioFile ?? song.audioFile);
    if (url && player.src !== url) {
      const wasPlaying = !player.paused;
      cancelCrossfade();
      pauseTracking();
      restoreTime.current ??= player.currentTime;
      setTrackSource(player, url);
      player.load();
      if (wasPlaying) void resume();
    }
    mixer.apply(player, activeSource?.normalization?.gainDb);
  });
  useEffect(() => { switchSource(); }, [activeSource, queueId]);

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
    if (!room) cloud.current?.takeControl();
    mixer.unlock();
    const player = audio.current;
    const version = ++playbackVersion.current;
    setError("");
    try {
      await player.play();
    } catch (reason) {
      if (version === playbackVersion.current && reason.name !== "AbortError") {
        if (player.error) return;
        setBuffering(false);
        setPlaying(false);
        setError("Không thể phát bài hát. Vui lòng thử lại.");
      }
    }
  }

  function start(track, onSwitch, requestedFadeMs) {
    if (!getAccountId(store)) return false;
    const player = audio.current;
    cancelCrossfade();
    const transition = ++transitionVersion.current;
    const next = secondaryAudio.current;
    const source = getMediaUrl(track.audioFile);
    const wasPreloaded = preloadedNext.current?.id === track._id && preloadedNext.current?.source === source && next.src === source;
    const durationMs = requestedFadeMs;
    if (!source) return false;
    if (!wasPreloaded) {
      next.pause();
      next.removeAttribute("src");
      setTrackSource(next, source);
      next.load();
      preloadedNext.current = { id: track._id, source };
    }
    next.currentTime = 0;
    mixer.setVolume(next, durationMs ? 0 : targetVolume.current);
    let finished = false;
    const finish = () => {
      if (finished || transitionVersion.current !== transition) return;
      finished = true;
      clearInterval(crossfadeTimer.current);
      crossfadeTimer.current = null;
      crossfadeMix.current = null;
      transitionPending.current = false;
      finishTransition.current = null;
      behavior("COMPLETE");
      player.pause(); player.removeAttribute("src"); player.load();
      audio.current = next; secondaryAudio.current = player;
      activeSlot.current = activeSlot.current === 0 ? 1 : 0;
      preloadedNext.current = null;
      mixer.setVolume(next, targetVolume.current);
      requestAudioFocus("music");
      beginListen(track);
      listen.current.started = true;
      listen.current.sample = { at: performance.now(), position: next.currentTime };
      setBuffering(false); clock.set(next.currentTime || 0);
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
      if (player.ended) { mixer.setVolume(next, targetVolume.current); finish(); return; }
      crossfadeTimer.current = setInterval(() => {
        if (player.ended) return finish();
        if (player.paused) return;
        const t = Math.min(1, Math.max(0, (player.currentTime - startAt) / fadeSeconds));
        const headroom = 1 / (1 + .415 * Math.sin(t * Math.PI));
        const outgoing = Math.cos(t * Math.PI / 2) * headroom;
        const incoming = Math.sin(t * Math.PI / 2) * headroom;
        crossfadeMix.current = { player, next, outgoing, incoming };
        mixer.setVolume(player, targetVolume.current * outgoing);
        mixer.setVolume(next, targetVolume.current * incoming);
        if (t >= 1) { clearInterval(crossfadeTimer.current); crossfadeTimer.current = null; mixer.setVolume(next, targetVolume.current); finish(); }
      }, 16);
    }).catch((reason) => {
      if (transitionVersion.current !== transition) return;
      transitionPending.current = false;
      finishTransition.current = null;
      crossfadeMix.current = null;
      next.pause();
      mixer.setVolume(next, targetVolume.current);
      if (reason?.name === "AbortError") { next.currentTime = 0; return; }
      next.removeAttribute("src"); preloadedNext.current = null;
      if (!player.ended) return;
      loadTrack(track); onSwitch?.();
    });
    return true;
  }

  function loadTrack(track) {
    cancelCrossfade();
    let player = audio.current;
    const preparedSource = nextSource?.songId === track._id ? nextSource : activeSource?.songId === track._id ? activeSource : null;
    const source = getMediaUrl(preparedSource?.audioFile ?? track.audioFile);
    if (!source) return;
    const prepared = secondaryAudio.current;
    const ready = !document.hidden && prepared.src === source && prepared.readyState >= 1 && !prepared.error;
    if (ready) {
      player.pause();
      player.removeAttribute("src");
      player.load();
      secondaryAudio.current = player;
      player = audio.current = prepared;
      activeSlot.current = 1 - activeSlot.current;
      preloadedNext.current = null;
      player.currentTime = 0;
    }
    mixer.apply(player, preparedSource?.normalization?.gainDb);
    beginListen(track);
    clock.set(0);
    setDuration(ready && Number.isFinite(player.duration) ? player.duration : 0);
    setPlaying(false);
    restoreTime.current = null;
    setBuffering(true);
    mixer.setVolume(player, targetVolume.current);
    if (!ready) setTrackSource(player, source);
    void resume();
  }

  const upcomingSong = peek(state);
  const nextSource = useSource(upcomingSong?._id, playbackSettings, accountId);
  const overlap = useOverlap(trackId, upcomingSong?._id, playbackSettings.enabled && state.repeatMode !== "ONE" ? playbackSettings.seconds : 0, accountId);
  const preparedSong = useMemo(() => nextSource ? { ...upcomingSong, audioFile: nextSource.audioFile } : upcomingSong, [nextSource, upcomingSong]);
  const pendingId = upcomingSong?.deferred ? upcomingSong._id : null;
  // A restored queue only has IDs. Resolve the immediate successor, not the whole list.
  useEffect(() => {
    if (!pendingId) return;
    const controller = new AbortController();
    const { signal } = controller;
    songApi.getSongById(pendingId, { signal }).then(({ data }) => {
      if (signal.aborted || !playable(data)) return;
      commit(s => {
        const next = { ...s };
        for (const key of ["originalContextTracks", "repeatOrder"]) {
          next[key] = s[key].map(t => t.deferred && t._id === pendingId ? data : t);
        }
        for (const key of lanes) {
          next[key] = s[key].map(q => q.track.deferred && q.songId === pendingId ? { ...q, track: data } : q);
        }
        return next;
      });
    }).catch(() => {});
    return () => controller.abort();
  }, [pendingId, accountId, commit]);
  const hasNext = Boolean(upcomingSong);
  const hasPrevious = Boolean(song);
  const queue = useMemo(() => state.current ? [state.current, ...upcoming(state)]
    .map(item => ({ ...item.track, queueItemId: item.queueItemId })) : [], [state]);

  function updateQueue(transform) {
    cloud.current?.takeControl();
    if (transitionPending.current) cancelCrossfade();
    commit(transform);
  }

  function select(next, follow = false) {
    if (!next?.current || !getAccountId(store) || (next.owner && next.owner !== getAccountId(store))) return false;
    restore.current?.abort();
    pendingEnd.current = false;
    refresh.current?.abort();
    const track = next.current.track;
    if (track.deferred) {
      cancelCrossfade();
      audio.current.pause();
      const request = new AbortController();
      refresh.current = request;
      setBuffering(true);
      void songApi.getSongById(track._id, { signal: request.signal }).then(({ data }) => {
        if (request.signal.aborted) return;
        if (!playable(data)) throw new Error();
        select({ ...next, current: { ...next.current, track: data } }, follow);
      }).catch(() => {
        if (request.signal.aborted) return;
        setBuffering(false);
        const remaining = advance({ ...next, repeatMode: "OFF" });
        if (remaining && ++failures.current <= 3) select({ ...remaining, repeatMode: next.repeatMode }, follow);
        else setError("Bài đã lưu không còn khả dụng.");
      });
      return true;
    }
    commit(() => ({ ...next, owner: getAccountId(store) }));
    loadTrack(track);
    if (follow && detail?.params.songId === song?._id) navigate("/songs/" + encodeURIComponent(track._id));
    return true;
  }

  function playCollection(tracks, id, source = { type: "PLAYLIST", name: "Danh sách phát" }, random, mode) {
    if (!requirePlayback()) return false;
    tracks = tracks.filter(playable);
    if (!tracks.length) return false;
    failures.current = 0;
    const s = live.current;
    const same = s.playbackContext?.type === source.type && s.playbackContext?.id === source.id &&
      s.playbackContext?.name === source.name && s.originalContextTracks.length === tracks.length &&
      s.originalContextTracks.every((t,i) => tracks[i]._id === t._id);
    if (!mode && same && id && id === s.current.songId && random === undefined) {
      if (audio.current.paused) toggle();
      return true;
    }
    const keep = !(s.playNextQueue.length || s.playLastQueue.length) ||
      !window.confirm("Xóa các bài đã thêm thủ công khi đổi nguồn phát? Chọn Hủy để giữ lại.");
    const next = context(s, tracks, id, source, keep, random);
    if (next === s) return false;
    if (mode === "RADIO") next.radio = id;
    if (mode === "SMART") next.smart = true;
    return select(next);
  }

  function playSong(track) {
    return playCollection([track], track._id, { type: "SINGLE", id: track._id, name: track.title });
  }

  function startRadio(track) {
    return playCollection([track], track._id, { type: "SINGLE", id: track._id, name: "Radio · " + track.title }, false, "RADIO");
  }

  function smartShuffle(tracks, source) {
    const s = live.current;
    if (!requirePlayback()) return;
    if (s.playbackContext?.type === source.type && s.playbackContext?.id === source.id) {
      updateQueue(switchSmart);
    } else playCollection(tracks, undefined, source, true, "SMART");
  }

  function actionEvent(eventType, songId) {
    const sync = cloud.current;
    if (!accountId || getAccountId(store) !== accountId || sync?.account !== accountId || sync.signal.aborted) return;
    const sample = listen.current;
    const playbackId = sample?.songId === songId ? sample.playbackId : token();
    const sessionId = live.current.playbackSessionId ?? undefined;
    void playbackApi.event({ eventId: token(), playbackId, sessionId, eventType, songId }, sync.signal).catch(() => {});
  }

  function enqueue(input, lane, source = { type: "SINGLE", name: "Thêm thủ công" }) {
    if (!requirePlayback()) return null;
    const tracks = (Array.isArray(input) ? input : [input]).filter(playable);
    if (!tracks.length) return false;
    if (!live.current.current) {
      if (!playCollection(tracks, tracks[0]._id, source)) return false;
    } else updateQueue(s => insert(s, tracks, lane, source));
    if (lane === "playNextQueue") actionEvent("PLAY_NEXT", tracks[0]._id);
    return true;
  }

  function playFromQueue(itemId) {
    if (!requirePlayback()) return false;
    const target = advance(live.current, false, itemId);
    if (target) behavior("SKIP");
    return select(target);
  }

  function toggle() {
    if (!requirePlayback() || !song) return;
    pendingEnd.current = false;
    if (transitionPending.current) cancelCrossfade();
    if (audio.current.paused) {
      if (audio.current.ended || !listen.current) { beginListen(song); listen.current.replay = true; }
      return resume();
    }
    playbackVersion.current += 1;
    audio.current.pause();
  }

  function skip(direction, natural = false) {
    if (!requirePlayback()) return;
    const s = live.current;
    if (direction < 0 && (audio.current.currentTime > 3 || !s.playbackHistory.length)) {
      seek(0);
      return;
    }
    const next = direction < 0 ? back(s) : advance(s, natural);
    if (next && !natural) behavior("SKIP");
    if (next === s) {
      beginListen(s.current.track);
      listen.current.replay = true;
      audio.current.currentTime = 0;
      void resume();
    } else if (!select(next, true)) {
      pendingEnd.current = Boolean(s.radio || s.autoplayEnabled);
      audio.current.pause();
      setPlaying(false);
    }
  }

  const resumePending = useEffectEvent(() => {
    if (!room && pendingEnd.current && live.current.autoplayQueue.length) select(advance(live.current), true);
  });
  useEffect(() => { resumePending(); }, [state.autoplayQueue]);

  function toggleRepeat() {
    updateQueue(s => ({ ...s, repeatMode: { OFF: "ALL", ALL: "ONE", ONE: "OFF" }[s.repeatMode] }));
  }

  function toggleAutoplay() {
    pendingEnd.current = false;
    if (live.current.radio) {
      updateQueue(s => ({ ...s, radio: null, autoplayEnabled: false, autoplayQueue: [], loading: false,
        exhausted: false, autoComplete: false, playbackContext: { ...s.playbackContext, name: s.originalContextTracks[0]?.title ?? "Bài hát" } }));
      return;
    }
    updateQueue(s => ({ ...s, autoplayEnabled: !s.autoplayEnabled, exhausted: Boolean(s.autoComplete), autoError: false, loading: false }));
  }

  function clearQueue() {
    pendingEnd.current = false;
    updateQueue(s => ({ ...s, forward: [], contextQueue: [], playNextQueue: [], playLastQueue: [],
      autoplayQueue: [], exhausted: true, autoComplete: false, loading: false, repeatMode: "OFF" }));
  }

  useEffect(() => {
    const inactive = secondaryAudio.current;
    if (!inactive || transitionPending.current || crossfadeMix.current) return;
    const upcoming = nextSource === undefined ? null : preparedSong;
    const source = upcoming?.audioFile ? getMediaUrl(upcoming.audioFile) : "";
    if (!source) {
      inactive.pause();
      inactive.removeAttribute("src");
      inactive.load();
      preloadedNext.current = null;
      return;
    }
    if (preloadedNext.current?.id === upcoming._id && preloadedNext.current?.source === source && inactive.src === source) {
      if (overlap > 0) inactive.preload = "auto";
      return;
    }
    inactive.pause();
    inactive.currentTime = 0;
    setTrackSource(inactive, source);
    inactive.preload = overlap > 0 || playbackSettings.gapless ? "auto" : "metadata";
    mixer.setVolume(inactive, targetVolume.current);
    inactive.load();
    preloadedNext.current = { id: upcoming._id, source };
  }, [queueId, preparedSong, playbackSettings, nextSource, overlap, mixer]);

  function maybeStartAutomaticCrossfade(player) {
    const settings = crossfade.current;
    if (!settings.enabled || settings.seconds <= 0 || state.repeatMode === "ONE" || !hasNext || transitionPending.current || crossfadeTimer.current) return;
    const upcoming = preparedSong;
    const nextAudio = secondaryAudio.current;
    if (!upcoming?.audioFile || !nextAudio || nextAudio.readyState < 2 || nextAudio.src !== getMediaUrl(upcoming.audioFile)) return;
    const remaining = player.duration - player.currentTime;
    const nextDuration = Number.isFinite(nextAudio.duration) && nextAudio.duration > 0 ? nextAudio.duration : settings.seconds;
    const fadeSeconds = Math.min(overlap, settings.seconds, player.duration, nextDuration);
    if (!Number.isFinite(remaining) || remaining <= 0 || remaining > fadeSeconds || fadeSeconds <= 0) return;
    const durationMs = Math.min(fadeSeconds, remaining) * 1000;
    mixer.apply(nextAudio, nextSource?.normalization?.gainDb);
    start(upcoming, () => {
      commit(s => advance(s) ?? s);
      if (detail?.params.songId === song._id) navigate(`/songs/${encodeURIComponent(upcoming._id)}`);
    }, durationMs);
  }
  function seek(seconds) {
    const player = audio.current;
    const length = Number.isFinite(player?.duration) ? player.duration : duration;
    if (!length || !player || !Number.isFinite(seconds)) return;
    cloud.current?.takeControl();
    if (transitionPending.current || crossfadeMix.current) cancelCrossfade();
    pauseTracking();
    player.currentTime = Math.max(0, Math.min(seconds, length));
    if (player.paused) cloud.current?.update(live.current, player.currentTime, volume);
    clock.set(player.currentTime);
    if (listen.current && !player.paused) listen.current.sample = { at: performance.now(), position: player.currentTime };
  }

  function changeVolume(level) {
    const nextVolume = Math.max(0, Math.min(1, Number(level)));
    if (!Number.isFinite(nextVolume)) return;

    targetVolume.current = nextVolume;
    const mix = crossfadeMix.current;
    if (mix && crossfadeTimer.current) {
      mixer.setVolume(mix.player, targetVolume.current * mix.outgoing);
      mixer.setVolume(mix.next, targetVolume.current * mix.incoming);
    } else {
      if (audio.current) mixer.setVolume(audio.current, targetVolume.current);
      if (secondaryAudio.current && secondaryAudio.current !== audio.current) mixer.setVolume(secondaryAudio.current, targetVolume.current);
    }
    setVolume(nextVolume);
    setMuted(false);
  }

  const saveSession = useEffectEvent(() => {
    if (room || personal.current) return;
    if (!accountId || getAccountId(store) !== accountId || live.current.owner !== accountId || !live.current.current) return;
    try {
      localStorage.setItem(storageKey(accountId), JSON.stringify({
        savedAt: Date.now(), state: pack(live.current), time: restoreTime.current ?? audio.current.currentTime, volume, muted,
        listen: listen.current && { playbackId: listen.current.playbackId, submitted: listen.current.submitted, seconds: listen.current.seconds }
      }));
    } catch { /* Private browsing or storage quota. */ }
  });
  useEffect(() => {
    if (!accountId || !state.current) return;
    const save = () => saveSession();
    save();
    const timer = setInterval(save, 10000);
    window.addEventListener("pagehide", save);
    return () => { clearInterval(timer); window.removeEventListener("pagehide", save); };
  }, [accountId, state, volume, muted, playing]);

  const restoreSession = useEffectEvent(async (id, signal, remote) => {
    let stored;
    try { stored = JSON.parse(localStorage.getItem(storageKey(id))); } catch { /* storage unavailable */ }
    if (stored?.state?.owner !== id) stored = null;
    if (signal.aborted || live.current.current || getAccountId(store) !== id) return;
    if (remote && !remote.snapshot) {
      try { localStorage.removeItem(storageKey(id)); } catch { /* storage unavailable */ }
      return;
    }
    const snapshot = remote?.snapshot;
    const useRemote = snapshot && (!stored || Date.parse(remote.updatedAt) > (stored.savedAt ?? 0));
    if (snapshot && !snapshot.currentQueueItemId && (useRemote || snapshot.queue.length === 0)) return;
    const matching = snapshot && stored && snapshot.currentQueueItemId === stored.state.current.queueItemId &&
      snapshot.queue.map(x => x.queueItemId).join() === snapshotOf(unpack(stored.state), "", 0, 1).queue.map(x => x.queueItemId).join();
    const saved = useRemote && !matching ? fromSnapshot(snapshot, id) : stored && unpack(stored.state);
    if (!saved?.current) return;
    if (useRemote) Object.assign(saved, { shuffle: snapshot.shuffle, repeatMode: snapshot.repeat, autoplayEnabled: snapshot.autoPlay });
    const time = useRemote ? snapshot.position : stored.time;
    let track = saved.current.track;
    try {
      const result = await songApi.getSongById(saved.current.songId, { signal });
      track = result.data;
    } catch (error) {
      if (error.response || !playable(track)) return;
    }
    if (signal.aborted || getAccountId(store) !== id || live.current.current || !playable(track)) return;
    saved.current.track = track;
    if (useRemote && !matching) {
      const type = saved.playbackContext.type;
      const name = type === "SINGLE" ? track.title : type === "ALBUM" ? track.albumDetails?.name ?? track.album
        : type === "ARTIST" ? track.artistDetails?.name ?? track.artist : null;
      if (name) saved.playbackContext.name = name;
    }
    saved.loading = false;
    saved.playbackSessionId = token();
    if ((matching || useRemote) && snapshot?.recommendationSessionId && snapshot.nextCursor && !saved.radio && !saved.smart) {
      saved.recommendationSessionId = snapshot.recommendationSessionId;
      saved.nextCursor = snapshot.nextCursor;
    }
    if (saved.autoError) saved.exhausted = false;
    commit(() => saved);
    changeVolume(useRemote ? snapshot.volume : stored.volume);
    setMuted(Boolean(stored?.muted));
    beginListen(track);
    if ((!useRemote || matching) && stored?.listen) Object.assign(listen.current, stored.listen);
    restoreTime.current = time;
    setTrackSource(audio.current, getMediaUrl(track.audioFile));
    audio.current.load();
  });

  useEffect(() => {
    if (!accountId) return;
    const controller = new AbortController();
    restore.current = controller;
    const sync = sessionSync(accountId, setSyncStatus);
    cloud.current = sync;
    void sync.open().then(remote => {
      if (!controller.signal.aborted) return restoreSession(accountId, controller.signal, remote);
    }).catch(() => {});
    return () => {
      controller.abort();
      sync.dispose();
      if (cloud.current === sync) cloud.current = null;
    };
  }, [accountId]);

  const checkpoint = useEffectEvent(() => {
    if (room || personal.current) return;
    cloud.current?.update(live.current, restoreTime.current ?? audio.current.currentTime, volume);
  });
  useEffect(() => {
    if (!state.current) return;
    checkpoint();
    if (!playing) return;
    const timer = setInterval(() => checkpoint(), 50000);
    return () => clearInterval(timer);
  }, [state, playing, volume]);

  async function manageSession(remove) {
    const sync = cloud.current;
    if (!sync) return;
    try {
      if (remove) {
        if (await sync.clear() && !sync.signal.aborted) close();
        else if (!sync.signal.aborted) toast.error("Chưa thể xóa phiên. Hãy kiểm tra đồng bộ.");
      } else {
        await sync.reclaim();
        sync.update(live.current, audio.current.currentTime, volume);
      }
    } catch { if (!sync.signal.aborted) toast.error("Chưa thể đồng bộ phiên nghe."); }
  }

  async function setHidden(id, hidden) {
    if (getAccountId(store) !== accountId) return;
    const signal = cloud.current?.signal;
    await playbackApi.hide(id, hidden, signal);
    if (signal?.aborted || accountId !== getAccountId(store)) return;
    updateQueue(s => {
      const ids = new Set(s.hiddenIds);
      if (hidden) ids.add(id);
      else ids.delete(id);
      const keep = item => !item.smartPick || !ids.has(item.songId);
      return { ...s, hiddenIds: [...ids], autoplayQueue: s.autoplayQueue.filter(item => !ids.has(item.songId)),
        contextQueue: s.contextQueue.filter(keep), forward: s.forward.filter(keep) };
    });
  }

  function behavior(eventType) {
    if (room) return;
    const sample = listen.current;
    if (!sample || sample.accountId !== getAccountId(store) || !sample.started) return;
    if (eventType !== "REPLAY") {
      if (sample.finished) return;
      sample.finished = true;
    }
    const body = { eventId: token(), playbackId: sample.playbackId, songId: sample.songId,
      sessionId: live.current.playbackSessionId, eventType, playedSeconds: Math.min(86400, sample.seconds) };
    void playbackApi.event(body, sample.controller.signal).catch(() => {});
  }
  function handlePlaying({ currentTarget: player }) {
    if (player !== audio.current || player.paused) return;
    mixer.apply(player, activeSource?.normalization?.gainDb);
    requestAudioFocus("music");
    setPlaying(true);
    setBuffering(false);
    if (listen.current) {
      listen.current.started = true;
      if (listen.current.replay) { behavior("REPLAY"); listen.current.replay = false; }
      listen.current.sample = { at: performance.now(), position: player.currentTime };
    }
  }

  function handleEnded({ currentTarget: player }) {
    if (player !== audio.current || !player.ended) return;
    if (room) {
      setPlaying(false);
      if (host && room.playing) void listening.command("NEXT");
      return;
    }
    behavior("COMPLETE");
    if (transitionPending.current) {
      if (crossfadeMix.current?.player === player) finishTransition.current?.();
      return;
    }
    setPlaying(false);
    setBuffering(false);
    skip(1, true);
  }

  function wait({ currentTarget: player }) {
    if (player !== audio.current || player.paused) return;
    pauseTracking();
    setBuffering(true);
  }

  function handleError({ currentTarget: player }) {
    if (player !== audio.current || !player.error || !player.hasAttribute("src")) return;
    if (room) { restoreTime.current = null; setBuffering(false); setError("Không tải được bài trong phòng."); return; }
    if (restoreTime.current !== null) {
      restoreTime.current = null;
      setError("Bài đã lưu không còn khả dụng.");
      return;
    }
    if (retryWithoutCapture(player)) return;
    const failed = listen.current;
    if (failed && !failed.refreshed) {
      failed.refreshed = true;
      const position = player.currentTime;
      const request = new AbortController();
      refresh.current = request;
      setBuffering(true);
      void songApi.getSongById(failed.songId, { signal: request.signal }).then(({ data }) => {
        if (request.signal.aborted || failed !== listen.current) return;
        if (!playable(data)) throw new Error();
        commit(s => ({ ...s, current: { ...s.current, track: data } }));
        setTrackSource(player, getMediaUrl(data.audioFile));
        player.currentTime = position;
        void resume();
      }).catch(() => {
        if (!request.signal.aborted && failed === listen.current) handleError({ currentTarget: player });
      });
      return;
    }
    setBuffering(false);
    setPlaying(false);
    const s = live.current;
    const next = advance({ ...s, repeatMode: "OFF" });
    if (++failures.current <= 3 && next) select({ ...next, repeatMode: s.repeatMode }, true);
    else setError("Không thể tải tệp âm thanh.");
  }

  const events = {
    muted, onPlaying: handlePlaying, onWaiting: wait, onSeeking: wait, onEnded: handleEnded, onError: handleError,
    onStalled(event) { if (event.currentTarget.readyState < 3) wait(event); },
    onLoadedMetadata({ currentTarget: player }) {
      if (player !== audio.current) return;
      mixer.apply(player, activeSource?.normalization?.gainDb);
      if (room) { restoreTime.current = null; synchronizeRoom(); return; }
      if (restoreTime.current !== null) {
        player.currentTime = Math.min(restoreTime.current, player.duration || Infinity);
        restoreTime.current = null;
      }
    },
    onCanPlay({ currentTarget }) { if (currentTarget === audio.current) setBuffering(false); },
    onSeeked(event) {
      if (event.currentTarget.readyState >= 3) handlePlaying(event);
    },
    onPause({ currentTarget: player }) {
      if (player !== audio.current || !player.paused) return;
      pauseTracking();
      setPlaying(false);
      setBuffering(false);
    },
    onTimeUpdate({ currentTarget: player }) {
      if (player !== audio.current) return;
      if (player.currentTime > 3) failures.current = 0;
      clock.set(player.currentTime);
      trackProgress(player);
      if (!document.hidden && !player.paused && !player.seeking) maybeStartAutomaticCrossfade(player);
    },
    onDurationChange({ currentTarget }) {
      if (currentTarget === audio.current) setDuration(Number.isFinite(currentTarget.duration) ? currentTarget.duration : 0);
    }
  };
  const roomNotice = () => { toast.info("Mở phòng nghe chung để quản lý phát nhạc."); navigate("/rooms"); return false; };
  const roomControls = room ? {
    roomLocked: !host, canJoinAudio: room.playing && !playing,
    hasNext: host && Boolean(song), hasPrevious: false,
    close: listening.disconnect, playSong: roomNotice, playCollection: roomNotice, playFromQueue: roomNotice,
    startRadio: roomNotice, smartShuffle: roomNotice, toggleRepeat: roomNotice, toggleShuffle: roomNotice,
    toggleAutoplay: roomNotice, clearQueue: roomNotice, moveQueue: roomNotice, manageSession: roomNotice,
    playNext: roomNotice, addToQueue: roomNotice,
    toggle: () => {
      mixer.unlock();
      if (room.playing && audio.current.paused) return synchronizeRoom();
      if (!host) return roomNotice();
      return listening.command(room.playing ? "PAUSE" : "PLAY", { position: audio.current.currentTime });
    },
    skip: direction => host && direction > 0 ? listening.command("NEXT") : roomNotice(),
    seek: position => host ? listening.command("SEEK", { position }) : roomNotice()
  } : {};
  const status = error ? "error" : buffering ? "buffering" : playing ? "playing" : song ? "paused" : "idle";
  return (
    <MusicPlayerContext.Provider value={{
      ...state, historyCache, startRadio, smartShuffle, playlistAdded: id => actionEvent("ADD_TO_PLAYLIST", id), syncStatus, manageSession, setHidden, currentQueueItemId: state.current?.queueItemId, song, queue, playing, clock,
      playbackStatus: status, isBuffering: buffering, repeat: state.repeatMode !== "OFF",
      volume, muted, duration, error, hasPrevious, hasNext, listenStats,
      listening, activeSource, playbackSettings, updatePlaybackSettings: applyPlaybackSettings,
      getAudioElement, studioRef, playSong, playCollection, playFromQueue, toggle, skip, seek, changeVolume, close,
      addToQueue: (input, source) => enqueue(input, "playLastQueue", source),
      playNext: (input, source) => enqueue(input, "playNextQueue", source),
      moveQueue: (lane, from, to, itemId) => updateQueue(s => {
        const index = itemId ? s[lane].findIndex(item => item.queueItemId === itemId) : from;
        return move(s, lane, index, to);
      }),
      clearQueue, toggleAutoplay, favoriteChanges, isFavorite, updateFavorite,
      toggleRepeat, toggleShuffle: () => updateQueue(shuffled),
      toggleMute: () => {
        if (volume === 0) changeVolume(.65);
        else setMuted(current => !current);
      },
      ...roomControls
    }}>
      <RoomSocialProvider room={room} events={listening.events} state={!room || !track ? "connected" : muted || volume===0 ? "muted" : !room.playing ? "paused" : playing && !buffering ? "playing" : buffering ? "connected" : "muted"}>
        <RecapSignals account={accountId}/>
        {children}
      </RoomSocialProvider>
      <audio {...events} preload="metadata" ref={firstSlot} />
      <audio {...events} preload="metadata" ref={secondSlot} aria-hidden="true" />
    </MusicPlayerContext.Provider>
  );
}
