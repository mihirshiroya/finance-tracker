import { useSelector, useDispatch } from "react-redux";
import { useEffect } from "react";
import { useGetCurrentUserQuery } from "../Api/authApi";
import { setUser, clearAuth, setLoading } from "../Slices/authSlice";

export const useAuth = () => {
  const dispatch = useDispatch();
  const { user, isAuthenticated, loading, error, checkedAuth } = useSelector(
    (state) => state.auth
  );

  // Always try to fetch current user on app startup if not checked yet
  const shouldFetchUser = !checkedAuth;

  const {
    data: currentUserData,
    isLoading: isCurrentUserLoading,
    error: currentUserError,
    refetch: refetchCurrentUser,
  } = useGetCurrentUserQuery(undefined, {
    skip: !shouldFetchUser, // Skip once already checked
    refetchOnMountOrArgChange: false,
  });

  // Set user when data is available
  useEffect(() => {
    if (currentUserData?.user) {
      console.log("✅ Setting user from /me:", currentUserData.user);
      dispatch(setUser(currentUserData.user));
    }
  }, [currentUserData, dispatch]);

  // Clear auth state if token is invalid or expired
  useEffect(() => {
    if (currentUserError && shouldFetchUser) {
      const isAuthError =
        currentUserError?.status === 401 ||
        currentUserError?.status === 403 ||
        currentUserError?.data?.message
          ?.toLowerCase()
          .includes("unauthorized") ||
        currentUserError?.data?.message?.toLowerCase().includes("token");

      if (isAuthError) {
        console.warn("⚠️ Clearing auth due to token error:", currentUserError);
        dispatch(clearAuth());
      }
    }
  }, [currentUserError, dispatch, shouldFetchUser]);

  // Sync loading state
  useEffect(() => {
    if (isCurrentUserLoading !== loading) {
      dispatch(setLoading(isCurrentUserLoading));
    }
  }, [isCurrentUserLoading, loading, dispatch]);

  return {
    user,
    isAuthenticated: !!user && isAuthenticated,
    loading: loading || isCurrentUserLoading,
    error: error || currentUserError,
    checkedAuth,
    refetchCurrentUser, // Expose refetch function
  };
};