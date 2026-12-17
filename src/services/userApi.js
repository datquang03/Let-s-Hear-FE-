import api from "./api";

// Reserve space for multipart headers below Vercel's default request limit.
const MULTIPART_AVATAR_LIMIT = 4 * 1024 * 1024;

const userApi = {
  setFavoritesPrivacy: async shareFavorites =>
    (await api.patch("/me/favorites-privacy", { shareFavorites })).data,
  favorites: async (userId, params, signal) =>
    (await api.get("/users/" + encodeURIComponent(userId) + "/favorites", { params, signal })).data,
  list: async (signal) => (await api.get("/users", { signal })).data,
  get: async (userId, signal) =>
    (await api.get(`/users/${encodeURIComponent(userId)}`, { signal })).data,
  updateStatus: async (userId, isActive) =>
    (await api.patch(`/users/${encodeURIComponent(userId)}/status`, { isActive })).data,
  async updateAvatar(userId, file, onProgress) {
    if (file.size <= MULTIPART_AVATAR_LIMIT) {
      const body = new FormData();
      body.set("avatar", file);
      return userApi.updateUser(userId, body, {
        onUploadProgress: ({ progress }) => {
          if (Number.isFinite(progress)) onProgress?.(progress * 100);
        },
      });
    }

    const { data: { data: upload } } = await api.post(
      `/users/${userId}/avatar-upload-token`,
      { contentType: file.type },
    );
    const { put } = await import("@vercel/blob/client");
    const { url } = await put(upload.pathname, file, {
      token: upload.token,
      contentType: upload.contentType,
      access: "public",
      onUploadProgress: ({ percentage }) => onProgress?.(percentage),
    });
    return userApi.updateUser(userId, { blobAvatarUrl: url });
  },
  updateUser: async (userId, formData, config) =>
    (await api.put(`/users/${userId}`, formData, config)).data,
};

export default userApi;
