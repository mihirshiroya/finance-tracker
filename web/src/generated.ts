import { api } from "./api";
const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    getStatus: build.query<GetStatusApiResponse, GetStatusApiArg>({
      query: () => ({ url: `/api/v1/status` }),
    }),
    getCsrf: build.query<GetCsrfApiResponse, GetCsrfApiArg>({
      query: () => ({ url: `/api/v1/auth/csrf` }),
    }),
    register: build.mutation<RegisterApiResponse, RegisterApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/auth/register`,
        method: "POST",
        body: queryArg.body,
      }),
    }),
    login: build.mutation<LoginApiResponse, LoginApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/auth/login`,
        method: "POST",
        body: queryArg.body,
      }),
    }),
    forgot: build.mutation<ForgotApiResponse, ForgotApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/auth/forgot`,
        method: "POST",
        body: queryArg.body,
      }),
    }),
    verify: build.mutation<VerifyApiResponse, VerifyApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/auth/verify`,
        method: "POST",
        body: queryArg.body,
      }),
    }),
    reset: build.mutation<ResetApiResponse, ResetApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/auth/reset`,
        method: "POST",
        body: queryArg.body,
      }),
    }),
    logout: build.mutation<LogoutApiResponse, LogoutApiArg>({
      query: () => ({ url: `/api/v1/auth/logout`, method: "POST" }),
    }),
    getMe: build.query<GetMeApiResponse, GetMeApiArg>({
      query: () => ({ url: `/api/v1/me` }),
    }),
    putMe: build.mutation<PutMeApiResponse, PutMeApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/me`,
        method: "PUT",
        body: queryArg.body,
      }),
    }),
    getSessions: build.query<GetSessionsApiResponse, GetSessionsApiArg>({
      query: () => ({ url: `/api/v1/sessions` }),
    }),
    deleteSessions: build.mutation<
      DeleteSessionsApiResponse,
      DeleteSessionsApiArg
    >({
      query: () => ({ url: `/api/v1/sessions`, method: "DELETE" }),
    }),
    deleteSession: build.mutation<
      DeleteSessionApiResponse,
      DeleteSessionApiArg
    >({
      query: (queryArg) => ({
        url: `/api/v1/sessions/${queryArg.id}`,
        method: "DELETE",
      }),
    }),
    getPasskeys: build.query<GetPasskeysApiResponse, GetPasskeysApiArg>({
      query: () => ({ url: `/api/v1/passkeys` }),
    }),
  }),
  overrideExisting: false,
});
export { injectedRtkApi as enhancedApi };
export type GetStatusApiResponse = /** status 200 Service is running */ {
  status: "ok";
};
export type GetStatusApiArg = void;
export type GetCsrfApiResponse = /** status 200 Success */ {
  token: string;
};
export type GetCsrfApiArg = void;
export type RegisterApiResponse = unknown;
export type RegisterApiArg = {
  body: {
    email: string;
    password: string;
  };
};
export type LoginApiResponse = unknown;
export type LoginApiArg = {
  body: {
    email: string;
    password: string;
  };
};
export type ForgotApiResponse = unknown;
export type ForgotApiArg = {
  body: {
    email: string;
  };
};
export type VerifyApiResponse = unknown;
export type VerifyApiArg = {
  body: {
    token: string;
  };
};
export type ResetApiResponse = unknown;
export type ResetApiArg = {
  body: {
    token: string;
    password: string;
  };
};
export type LogoutApiResponse = unknown;
export type LogoutApiArg = void;
export type GetMeApiResponse = /** status 200 Success */ {
  email: string;
  currency: string;
  timeZone: string;
  theme: "light" | "dark" | "system";
};
export type GetMeApiArg = void;
export type PutMeApiResponse = /** status 200 Success */ {
  email: string;
  currency: string;
  timeZone: string;
  theme: "light" | "dark" | "system";
};
export type PutMeApiArg = {
  body: {
    currency: string;
    timeZone: string;
    theme: "light" | "dark" | "system";
  };
};
export type GetSessionsApiResponse = /** status 200 Success */ {
  id: string;
  current: boolean;
  lastAccess: string;
}[];
export type GetSessionsApiArg = void;
export type DeleteSessionsApiResponse = unknown;
export type DeleteSessionsApiArg = void;
export type DeleteSessionApiResponse = unknown;
export type DeleteSessionApiArg = {
  id: string;
};
export type GetPasskeysApiResponse = /** status 200 Success */ {
  id: string;
  label: string;
}[];
export type GetPasskeysApiArg = void;
export const {
  useGetStatusQuery,
  useGetCsrfQuery,
  useRegisterMutation,
  useLoginMutation,
  useForgotMutation,
  useVerifyMutation,
  useResetMutation,
  useLogoutMutation,
  useGetMeQuery,
  usePutMeMutation,
  useGetSessionsQuery,
  useDeleteSessionsMutation,
  useDeleteSessionMutation,
  useGetPasskeysQuery,
} = injectedRtkApi;
