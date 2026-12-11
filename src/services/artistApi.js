import api from "./api";

const artistsPath = "/artists";
const artistPath = (id) => `${artistsPath}/${encodeURIComponent(id)}`;

const artistApi = {
  list: async (signal) => (await api.get(artistsPath, { signal })).data,
  get: async (id, { signal } = {}) => (await api.get(artistPath(id), { signal })).data,
  create: async (data) => (await api.post(artistsPath, data)).data,
  update: async (id, data) => (await api.put(artistPath(id), data)).data,
  remove: async (id) => { await api.delete(artistPath(id)); },
};

export default artistApi;
