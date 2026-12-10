import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  currentUser: null,
  status: "loading",
  initialized: false,
  error: null,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setAuthLoading(state) {
      state.status = "loading";
      state.error = null;
    },
    setCurrentUser(state, action) {
      state.currentUser = action.payload;
      state.status = "authenticated";
      state.initialized = true;
      state.error = null;
    },
    clearCurrentUser(state) {
      state.currentUser = null;
      state.status = "unauthenticated";
      state.initialized = true;
      state.error = null;
    },
    setAuthError(state, action) {
      state.status = state.currentUser ? "authenticated" : "unauthenticated";
      state.initialized = true;
      state.error = action.payload;
    },
    updateCurrentUser(state, action) {
      if (state.currentUser) {
        state.currentUser = { ...state.currentUser, ...action.payload };
      }
    },
  },
});

export const {
  clearCurrentUser,
  setAuthError,
  setAuthLoading,
  setCurrentUser,
  updateCurrentUser,
} = authSlice.actions;

export default authSlice.reducer;
