import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { useDispatch, useSelector } from "react-redux";
import AuthContext from "./auth-context";
import authApi from "../services/authApi";
import { getErrorMessage, handleApiError } from "../utils/errorHandler";
import {
  clearCurrentUser,
  setAuthError,
  setAuthLoading,
  setCurrentUser,
  updateCurrentUser as updateCurrentUserAction,
} from "../features/auth/authSlice";

const getUserFromResponse = (response) => {
  const user = response?.data ?? response;
  if (!user || typeof user !== "object" || Array.isArray(user)) {
    throw new Error("Dữ liệu người dùng trả về không hợp lệ");
  }
  return user;
};

const AuthProvider = ({ children }) => {
  const dispatch = useDispatch();
  const { currentUser, status, initialized, error } = useSelector(
    (state) => state.auth,
  );
  const initializationStarted = useRef(false);
  const authRequestVersion = useRef(0);
  const userId = currentUser?._id ?? currentUser?.id;

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    let pending = false;
    async function heartbeat() {
      if (pending || controller.signal.aborted || document.hidden) return;
      pending = true;
      try {
        await authApi.heartbeat(controller.signal);
      } catch (error) {
        // Transient failures can wait until the next tick.
        if (!controller.signal.aborted && error.response?.status === 401) {
          controller.abort();
          dispatch(clearCurrentUser());
        }
      } finally {
        pending = false;
      }
    }
    const timer = setInterval(heartbeat, 60000);
    document.addEventListener("visibilitychange", heartbeat);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", heartbeat);
    };
  }, [dispatch, userId]);

  useEffect(() => {
    if (initializationStarted.current) return;
    initializationStarted.current = true;
    const requestVersion = authRequestVersion.current;

    authApi
      .getCurrentUser()
      .then((response) => {
        if (requestVersion === authRequestVersion.current) {
          dispatch(setCurrentUser(getUserFromResponse(response)));
        }
      })
      .catch((requestError) => {
        if (requestVersion !== authRequestVersion.current) return;
        if (requestError.response?.status === 401) {
          dispatch(clearCurrentUser());
          return;
        }

        const message = handleApiError(
          requestError,
          "Không thể tải thông tin tài khoản",
        );
        dispatch(setAuthError(message));
      });
  }, [dispatch]);

  const refreshCurrentUser = useCallback(async () => {
    const requestVersion = ++authRequestVersion.current;
    dispatch(setAuthLoading());
    try {
      const response = await authApi.getCurrentUser();
      const user = getUserFromResponse(response);
      if (requestVersion === authRequestVersion.current) {
        dispatch(setCurrentUser(user));
      }
      return user;
    } catch (requestError) {
      const message = getErrorMessage(
        requestError,
        "Không thể tải thông tin tài khoản",
      );
      if (requestVersion === authRequestVersion.current && (
        requestError.response?.status === 401 ||
        requestError.response?.status === 404
      )) {
        dispatch(clearCurrentUser());
      } else if (requestVersion === authRequestVersion.current) {
        dispatch(setAuthError(message));
      }
      throw new Error(message, { cause: requestError });
    }
  }, [dispatch]);

  const login = useCallback(
    async (credentials) => {
      authRequestVersion.current += 1;
      dispatch(setAuthLoading());
      try {
        await authApi.login(credentials);
        return await refreshCurrentUser();
      } catch (requestError) {
        const message = getErrorMessage(requestError, "Đăng nhập thất bại");
        dispatch(setAuthError(message));
        throw new Error(message, { cause: requestError });
      }
    },
    [dispatch, refreshCurrentUser],
  );

  const register = useCallback(async (details) => {
    try {
      return await authApi.register(details);
    } catch (requestError) {
      throw new Error(getErrorMessage(requestError, "Đăng ký thất bại"), {
        cause: requestError,
      });
    }
  }, []);

  const logout = useCallback(async () => {
    authRequestVersion.current += 1;
    dispatch(setAuthLoading());
    try {
      const response = await authApi.logout();
      dispatch(clearCurrentUser());
      return response;
    } catch (requestError) {
      const message = getErrorMessage(requestError, "Đăng xuất thất bại");
      dispatch(setAuthError(message));
      throw new Error(message, { cause: requestError });
    }
  }, [dispatch]);

  const callAuthApi = useCallback(async (request, fallback) => {
    try {
      return await request();
    } catch (requestError) {
      throw new Error(getErrorMessage(requestError, fallback), {
        cause: requestError,
      });
    }
  }, []);

  const forgotPassword = useCallback(
    (details) =>
      callAuthApi(
        () => authApi.forgotPassword(details),
        "Không thể gửi mã khôi phục",
      ),
    [callAuthApi],
  );
  const verifyPasswordResetOtp = useCallback(
    (details) =>
      callAuthApi(
        () => authApi.verifyPasswordResetOtp(details),
        "Không thể xác minh mã OTP",
      ),
    [callAuthApi],
  );
  const resetPassword = useCallback(
    (details) =>
      callAuthApi(
        () => authApi.resetPassword(details),
        "Không thể đặt lại mật khẩu",
      ),
    [callAuthApi],
  );
  const changePassword = useCallback(
    (details) =>
      callAuthApi(
        () => authApi.changePassword(details),
        "Không thể thay đổi mật khẩu",
      ),
    [callAuthApi],
  );
  const changeEmail = useCallback(
    (details) =>
      callAuthApi(
        () => authApi.changeEmail(details),
        "Không thể thay đổi email",
      ),
    [callAuthApi],
  );
  const updateCurrentUser = useCallback(
    (userChanges) => dispatch(updateCurrentUserAction(userChanges)),
    [dispatch],
  );

  const value = useMemo(
    () => ({
      currentUser,
      isAuthenticated: Boolean(currentUser),
      isLoading: !initialized || status === "loading",
      error,
      login,
      register,
      logout,
      refreshCurrentUser,
      updateCurrentUser,
      forgotPassword,
      verifyPasswordResetOtp,
      resetPassword,
      changePassword,
      changeEmail,
    }),
    [
      currentUser,
      initialized,
      status,
      error,
      login,
      register,
      logout,
      refreshCurrentUser,
      updateCurrentUser,
      forgotPassword,
      verifyPasswordResetOtp,
      resetPassword,
      changePassword,
      changeEmail,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthProvider;
