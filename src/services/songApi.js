import api from "./api";

const songsPath = "/songs";
const songPath = (id) => `${songsPath}/${encodeURIComponent(id)}`;

const songApi = {
  getUploadMode: async () => (await api.get(songsPath + "/upload-mode")).data,
  createUploadToken: async (kind, extension) =>
    (await api.post(songsPath + "/upload-token", { kind, extension })).data,
  getAllSongs: async (params, { signal } = {}) =>
    (await api.get(songsPath, { params, signal })).data,
  getAllArtists: async ({ signal } = {}) =>
    (await api.get(`${songsPath}/artists`, { signal })).data,
  getMyListeningInsights: async ({ signal } = {}) =>
    (await api.get(`${songsPath}/me/listening-insights`, { signal })).data,
  getMyFavorites: async (params, { signal } = {}) =>
    (await api.get(`${songsPath}/me/favorites`, { params, signal })).data,
  addFavorite: async (id, { signal } = {}) =>
    (await api.post(`${songPath(id)}/favorite`, undefined, { signal })).data,
  removeFavorite: async (id, { signal } = {}) =>
    (await api.delete(`${songPath(id)}/favorite`, { signal })).data,
  getSongById: async (id, { signal } = {}) =>
    (await api.get(songPath(id), { signal })).data,
  searchSongs: async (params, { signal } = {}) =>
    (await api.get(`${songsPath}/search`, { params, signal })).data,
  getSongsByTitle: async (title, params, { signal } = {}) =>
    (
      await api.get(`${songsPath}/title/${encodeURIComponent(title)}`, {
        params,
        signal,
      })
    ).data,
  getSongsByArtist: async (artist, params, { signal } = {}) =>
    (
      await api.get(`${songsPath}/artist/${encodeURIComponent(artist)}`, {
        params,
        signal,
      })
    ).data,
  getSongsByAlbum: async (album, params, { signal } = {}) =>
    (
      await api.get(`${songsPath}/album/${encodeURIComponent(album)}`, {
        params,
        signal,
      })
    ).data,
  getSongsByGenre: async (genre, params, { signal } = {}) =>
    (
      await api.get(`${songsPath}/genre/${encodeURIComponent(genre)}`, {
        params,
        signal,
      })
    ).data,
  getSongsByReleaseDate: async (releaseDate, params, { signal } = {}) =>
    (
      await api.get(
        `${songsPath}/release-date/${encodeURIComponent(releaseDate)}`,
        { params, signal },
      )
    ).data,

  recordSongListen: async (id, { playbackId, listenedDuration }, { signal } = {}) =>
    (
      await api.post(`${songPath(id)}/listens`, {
        playbackId,
        listenedDuration,
      }, { signal })
    ).data,
  getSongListenStats: async (id, { signal } = {}) =>
    (await api.get(`${songPath(id)}/listens`, { signal })).data,

  // FormData uses audioFile for audio and coverImage for the optional cover.
  createSong: async (formData) => (await api.post(songsPath, formData)).data,
  updateSong: async (id, payload) =>
    (await api.put(songPath(id), payload)).data,
  deleteSong: async (id) => (await api.delete(songPath(id))).data,
  deleteAllSongs: async () => (await api.delete(songsPath)).data,
};

export default songApi;
