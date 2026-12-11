import api from "./api";

const albumsPath = "/albums";
const albumPath = (id) => `${albumsPath}/${encodeURIComponent(id)}`;

const albumApi = {
  list: async (signal) => (await api.get(albumsPath, { signal })).data,
  get: async (id, { signal } = {}) => (await api.get(albumPath(id), { signal })).data,
  create: async (data) => (await api.post(albumsPath, data)).data,
  update: async (id, data) => (await api.put(albumPath(id), data)).data,
  remove: async (id) => { await api.delete(albumPath(id)); },
};

export default albumApi;
