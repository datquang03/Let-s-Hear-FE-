import api from "./api";

const userApi = {
  updateUser: async (userId, formData) =>
    (await api.put(`/users/${userId}`, formData)).data,
};

export default userApi;
