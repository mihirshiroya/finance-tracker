import { createSlice } from "@reduxjs/toolkit";
import { authApi } from "../Api/authApi";

const initialState = {
  user: null,
  isAuthenticated: false,
  loading: false,
  error: null,
  checkedAuth: false, // Flag to track if we've checked auth on startup
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    setUser: (state, action) => {
      state.user = action.payload;
      state.isAuthenticated = !!action.payload;
    },
    clearAuth: (state) => {
      state.user = null;
      state.isAuthenticated = false;
      state.error = null;
      state.checkedAuth = true; // Mark as checked when clearing
    },
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
    setError: (state, action) => {
      state.error = action.payload;
      state.loading = false;
    },
    setCheckedAuth: (state, action) => {
      state.checkedAuth = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      // Register
      .addMatcher(authApi.endpoints.register.matchPending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addMatcher(
        authApi.endpoints.register.matchFulfilled,
        (state, action) => {
          state.loading = false;
          state.user = action.payload.user;
          state.isAuthenticated = true;
          state.error = null;
          state.checkedAuth = true;
        }
      )
      .addMatcher(authApi.endpoints.register.matchRejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.data?.message || "Registration failed";
        state.isAuthenticated = false;
        state.user = null;
      })

      // Login
      .addMatcher(authApi.endpoints.login.matchPending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addMatcher(authApi.endpoints.login.matchFulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.error = null;
        state.checkedAuth = true;
      })
      .addMatcher(authApi.endpoints.login.matchRejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.data?.message || "Login failed";
        state.isAuthenticated = false;
        state.user = null;
      })

      // Logout
      .addMatcher(authApi.endpoints.logout.matchPending, (state) => {
        state.loading = true;
      })
      .addMatcher(authApi.endpoints.logout.matchFulfilled, (state) => {
        state.user = null;
        state.isAuthenticated = false;
        state.loading = false;
        state.error = null;
        state.checkedAuth = true;
      })
      .addMatcher(authApi.endpoints.logout.matchRejected, (state) => {
        state.user = null;
        state.isAuthenticated = false;
        state.loading = false;
        state.checkedAuth = true;
      })

      // Get Current User
      .addMatcher(authApi.endpoints.getCurrentUser.matchPending, (state) => {
        state.loading = true;
      })
      .addMatcher(
        authApi.endpoints.getCurrentUser.matchFulfilled,
        (state, action) => {
          state.user = action.payload.user;
          state.isAuthenticated = true;
          state.loading = false;
          state.error = null;
          state.checkedAuth = true; // Mark auth check complete
        }
      )
      .addMatcher(
        authApi.endpoints.getCurrentUser.matchRejected,
        (state, action) => {
          state.user = null;
          state.isAuthenticated = false;
          state.loading = false;
          state.checkedAuth = true; // Mark complete even if failed

          if (action.payload?.status !== 401) {
            state.error =
              action.payload?.data?.message || "Failed to get user data";
          }
        }
      );
  },
});

export const { clearError, setUser, clearAuth, setLoading, setError, setCheckedAuth } =
  authSlice.actions;

export default authSlice.reducer;