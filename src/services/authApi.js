import api from "./api";

const authApi = {
  heartbeat: (signal) => api.post("/auth/heartbeat", undefined, { signal, timeout: 15000 }),
  getCurrentUser: async () => (await api.get("/auth/me")).data,
  login: async (credentials) => (await api.post("/auth/login", credentials)).data,
  logout: async () => (await api.post("/auth/logout")).data,
  register: async (details) => (await api.post("/auth/register", details)).data,
  changePassword: async (details) =>
    (await api.post("/auth/change-password", details)).data,
  changeEmail: async (details) =>
    (await api.post("/auth/change-email", details)).data,
  resendVerification: async (email) =>
    (await api.post("/auth/resend-verification", { email })).data,
  forgotPassword: async (details) =>
    (await api.post("/auth/forgot-password", details)).data,
  verifyPasswordResetOtp: async (details) =>
    (await api.post("/auth/verify-reset-otp", details)).data,
  resetPassword: async (details) =>
    (await api.post("/auth/reset-password", details)).data,
};

export default authApi;
