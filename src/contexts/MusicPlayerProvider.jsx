import { useCallback, useEffect, useRef, useState } from "react";
import { useSelector, useStore } from "react-redux";
import { useMatch, useNavigate } from "react-router-dom";
import { MusicPlayerContext } from "./musicPlayerContext";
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

export default function MusicPlayerProvider({ children }) {
  const detail = useMatch("/songs/:songId");
  const navigate = useNavigate();
  const store = useStore();
  const accountId = useSelector(selectAccountId);
  const audio = useRef(null);
  const getAudioElement = useCallback(() => audio.current, []);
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
  }, []);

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

  function start(track) {
    const player = audio.current;
    const source = getMediaUrl(track.audioFile);
    if (!source) return;
    beginListen(track);
    setSong(track);
    setPosition(0);
    setDuration(0);
    setPlaying(false);
    player.volume = volume;
    if (supportsAnonymousCapture(source)) player.crossOrigin = "anonymous";
    else player.removeAttribute("crossorigin");
    player.src = source;
    void resume();
  }

  async function loadQueue(track, controller) {
    const options = { signal: controller.signal };
    const playable = (response) => response.data.filter((item) => item._id !== track._id && item.audioFile);
    try {
      let related = [];
      if (track.genre) {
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
    if (!track.audioFile) return false;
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
    if (audio.current.paused) {
      if (audio.current.ended && song) beginListen(song);
      return resume();
    }
    playbackVersion.current += 1;
    audio.current.pause();
  }

  const index = queue.findIndex((track) => track._id === song?._id);
  const hasNext = index >= 0 && index < queue.length - 1;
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
    const track = queue.find((item) => item._id === id);
    if (!track?.audioFile) return false;
    if (id === song?._id) toggle();
    else start(track);
    return true;
  }

  function skip(direction) {
    const track = index >= 0 ? queue[index + direction] : null;
    if (!track) return;
    start(track);
    if (detail?.params.songId === song._id) {
      navigate(`/songs/${encodeURIComponent(track._id)}`);
    }
  }

  function seek(seconds) {
    if (!duration) return;
    pauseTracking();
    audio.current.currentTime = Math.max(0, Math.min(seconds, duration));
    setPosition(audio.current.currentTime);
  }

  function changeVolume(level) {
    audio.current.volume = level;
    setVolume(level);
    setMuted(false);
  }

  return (
    <MusicPlayerContext.Provider value={{
      song, queue, playing, repeat, shuffle, volume, muted, position, duration, error, hasPrevious, hasNext, listenStats,
      getAudioElement, playSong, playCollection, playFromQueue, toggle, skip, seek, changeVolume, close,
      favoriteChanges, isFavorite, updateFavorite,
      toggleRepeat: () => setRepeat((current) => !current),
      toggleShuffle,
      toggleMute: () => {
        if (volume === 0) changeVolume(.65);
        else setMuted((current) => !current);
      },
    }}>
      {children}
      <audio
        ref={audio}
        muted={muted}
        preload="metadata"
        onPlay={(event) => setPlaying(!event.currentTarget.paused)}
        onPlaying={({ currentTarget }) => {
          if (listen.current) listen.current.sample = { at: performance.now(), position: currentTarget.currentTime };
        }}
        onWaiting={pauseTracking}
        onSeeking={pauseTracking}
        onSeeked={({ currentTarget }) => {
          if (listen.current && !currentTarget.paused && currentTarget.readyState >= 3) {
            listen.current.sample = { at: performance.now(), position: currentTarget.currentTime };
          }
        }}
        onPause={(event) => {
          pauseTracking();
          setPlaying(!event.currentTarget.paused);
        }}
        onTimeUpdate={({ currentTarget }) => {
          setPosition(currentTarget.currentTime);
          trackProgress(currentTarget);
        }}
        onDurationChange={(event) => {
          const length = event.currentTarget.duration;
          setDuration(Number.isFinite(length) && length > 0 ? length : 0);
        }}
        onEnded={(event) => {
          if (!event.currentTarget.ended) return;
          setPlaying(false);
          if (repeat && song) {
            beginListen(song);
            event.currentTarget.currentTime = 0;
            void resume();
          } else if (hasNext) skip(1);
        }}
        onError={(event) => {
          const player = event.currentTarget;
          if (!player.hasAttribute("src") || !player.error || retryWithoutCapture(player)) return;
          setPlaying(false);
          setError("Không thể tải tệp âm thanh.");
        }}
      />
    </MusicPlayerContext.Provider>
  );
}
