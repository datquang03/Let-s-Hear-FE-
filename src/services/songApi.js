import api from "./api";

/** @type {{signal?: AbortSignal}} */
const defaultOptions = {};
const songsPath = "/songs";
const songPath = (id) => `${songsPath}/${encodeURIComponent(id)}`;
const commentsPath = (id, parent) => `${songPath(id)}/comments` +
  (parent ? `/${encodeURIComponent(parent)}/replies` : "");

const songApi = {
  getComments: async (id, parent, page, limit, signal, sort = "newest", focus) =>
    (await api.get(commentsPath(id, parent), { params: { page, limit, sort, focus }, signal })).data,
  postComment: async (id, parent, content) =>
    (await api.post(commentsPath(id, parent), { content })).data.data,
  reactToComment: async (id, commentId, icon) => {
    const path = `${commentsPath(id)}/${encodeURIComponent(commentId)}/reaction`;
    const response = icon ? await api.put(path, { icon }) : await api.delete(path);
    return response.data.data;
  },
  recommendations: (limit = 20, signal) => get("/songs/me/recommendations", { limit }, signal),
  trending: (params, signal) => get("/songs/trending", params, signal),
  labels: signal => get("/songs/labels", {}, signal),
  listeners: (id, params, signal) => get(songPath(id) + "/listeners", params, signal),
  getUploadMode: async () => (await api.get(songsPath + "/upload-mode")).data,
  createUploadToken: async (kind, extension) =>
    (await api.post(songsPath + "/upload-token", { kind, extension })).data,
  getAllSongs: async (params, { signal } = defaultOptions) =>
    (await api.get(songsPath, { params, signal })).data,
  getAllArtists: async ({ signal } = defaultOptions) =>
    (await api.get(`${songsPath}/artists`, { signal })).data,
  listeningHistory: (page, signal) => get("/songs/me/listening-history", { page, limit: 24 }, signal),
  getMyListeningInsights: async ({ signal } = defaultOptions) =>
    (await api.get(`${songsPath}/me/listening-insights`, { signal })).data,
  getMyFavorites: async (params, { signal } = defaultOptions) =>
    (await api.get(`${songsPath}/me/favorites`, { params, signal })).data,
  addFavorite: async (id, { signal } = defaultOptions) =>
    (await api.post(`${songPath(id)}/favorite`, undefined, { signal })).data,
  removeFavorite: async (id, { signal } = defaultOptions) =>
    (await api.delete(`${songPath(id)}/favorite`, { signal })).data,
  getSongById: async (id, { signal } = defaultOptions) =>
    (await api.get(songPath(id), { signal })).data,
  searchSongs: async (params, { signal } = defaultOptions) =>
    (await api.get(`${songsPath}/search`, { params, signal })).data,
  getSongsByTitle: async (title, params, { signal } = defaultOptions) =>
    (
      await api.get(`${songsPath}/title/${encodeURIComponent(title)}`, {
        params,
        signal,
      })
    ).data,
  getSongsByArtist: async (artist, params, { signal } = defaultOptions) =>
    (
      await api.get(`${songsPath}/artist/${encodeURIComponent(artist)}`, {
        params,
        signal,
      })
    ).data,
  getSongsByAlbum: async (album, params, { signal } = defaultOptions) =>
    (
      await api.get(`${songsPath}/album/${encodeURIComponent(album)}`, {
        params,
        signal,
      })
    ).data,
  getSongsByGenre: async (genre, params, { signal } = defaultOptions) =>
    (
      await api.get(`${songsPath}/genre/${encodeURIComponent(genre)}`, {
        params,
        signal,
      })
    ).data,
  getSongsByReleaseDate: async (releaseDate, params, { signal } = defaultOptions) =>
    (
      await api.get(
        `${songsPath}/release-date/${encodeURIComponent(releaseDate)}`,
        { params, signal },
      )
    ).data,

  recordSongListen: async (id, { playbackId, listenedDuration }, { signal } = defaultOptions) =>
    (
      await api.post(`${songPath(id)}/listens`, {
        playbackId,
        listenedDuration,
      }, { signal })
    ).data,
  getSongListenStats: async (id, { signal } = defaultOptions) =>
    (await api.get(`${songPath(id)}/listens`, { signal })).data,

  // FormData uses audioFile for audio and coverImage for the optional cover.
  createSong: async (formData) => (await api.post(songsPath, formData)).data,
  updateSong: async (id, payload) =>
    (await api.put(songPath(id), payload)).data,
  deleteSong: async (id) => (await api.delete(songPath(id))).data,
  deleteAllSongs: async () => (await api.delete(songsPath)).data,
};

// Keep pagination and metadata alongside data for all new endpoints.
const get = async (path, params, signal) => (await api.get(path, { params, signal })).data;
const send = async (method, url, data) => {
  const response = await api.request({ method, url, data });
  return response.status === 204 ? null : response.data;
};
const comment = (id, cid) => commentsPath(id) + "/" + encodeURIComponent(cid);
export const commentApi = {
  mentions: (id, q, signal) => get(commentsPath(id) + "/mentions", { q }, signal),
  edit: (id, cid, content) => send("patch", comment(id, cid), { content }),
  remove: (id, cid) => send("delete", comment(id, cid)),
  pin: (id, cid, pinned) => send("put", comment(id, cid) + "/pin", { pinned }),
  report: (id, cid, reason) => send("post", comment(id, cid) + "/report", { reason }),
  reports: (params, signal) => get("/admin/comment-reports", params, signal),
  resolve: (rid, resolved = true) => send("patch", "/admin/comment-reports/" + encodeURIComponent(rid), { resolved }),
};

const playlist = id => "/playlists/" + encodeURIComponent(id);
export const playlistApi = {
  async coverFields(form, setProgress) {
    const file = form.get("playlistCover");
    if (!file?.name) return form.has("removeCover") ? { coverImage: null } : {};
    const extension = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" }[file.type];
    if (!extension || file.size < 1 || file.size > 5 * 1024 ** 2) {
      throw new Error("Ảnh bìa không đúng định dạng hoặc vượt quá 5 MiB.");
    }
    setProgress(0);
    const { data: { pathname, token, contentType } } = await send("post", "/playlists/cover-upload-token", { extension });
    const { put } = await import("@vercel/blob/client");
    const { url } = await put(pathname, file, {
      token, contentType, access: "public",
      onUploadProgress: ({ percentage }) => setProgress(Math.round(percentage)),
    });
    return { blobCoverUrl: url };
  },
  mine: (params, signal) => get("/playlists", params, signal),
  saved: (params, signal) => get("/playlists/saved", params, signal),
  byUser: (id, params, signal) => get("/playlists/user/" + encodeURIComponent(id), params, signal),
  detail: (id, signal) => get(playlist(id), {}, signal),
  create: fields => send("post", "/playlists", fields),
  update: (id, fields) => send("patch", playlist(id), fields),
  remove: id => send("delete", playlist(id)),
  toggleSong: (id, sid, add) => send(add ? "put" : "delete", playlist(id) + "/songs/" + encodeURIComponent(sid)),
  reorder: (id, songIds) => send("put", playlist(id) + "/order", { songIds }),
  save: (id, saved) => send(saved ? "put" : "delete", playlist(id) + "/save"),
  share: (id, userId) => send("post", playlist(id) + "/share", { userId }),
};

export const notificationApi = {
  list: (params, signal) => get("/notifications", params, signal),
  count: signal => get("/notifications/unread-count", {}, signal),
  socketTicket: async () => (await api.post("/notifications/socket-ticket", undefined, { timeout: 8000 })).data,
  read: id => send("patch", "/notifications/" + encodeURIComponent(id) + "/read"),
  readAll: () => send("patch", "/notifications/read-all"),
  remove: id => send("delete", "/notifications/" + encodeURIComponent(id)),
};

export const nowPlaying = (id, signal) => get("/users/" + encodeURIComponent(id) + "/now-playing", {}, signal);

export default songApi;
