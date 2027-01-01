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
    getAccounts: build.query<GetAccountsApiResponse, GetAccountsApiArg>({
      query: () => ({ url: `/api/v1/accounts` }),
    }),
    createAccount: build.mutation<
      CreateAccountApiResponse,
      CreateAccountApiArg
    >({
      query: (queryArg) => ({
        url: `/api/v1/accounts`,
        method: "POST",
        body: queryArg.newAccount,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    getCategories: build.query<GetCategoriesApiResponse, GetCategoriesApiArg>({
      query: () => ({ url: `/api/v1/categories` }),
    }),
    getTransactions: build.query<
      GetTransactionsApiResponse,
      GetTransactionsApiArg
    >({
      query: () => ({ url: `/api/v1/transactions` }),
    }),
    createEntry: build.mutation<CreateEntryApiResponse, CreateEntryApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/transactions`,
        method: "POST",
        body: queryArg.newEntry,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    editEntry: build.mutation<EditEntryApiResponse, EditEntryApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/transactions/${queryArg.id}`,
        method: "PUT",
        body: queryArg.editEntry,
      }),
    }),
    deleteEntry: build.mutation<DeleteEntryApiResponse, DeleteEntryApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/transactions/${queryArg.id}`,
        method: "DELETE",
        params: {
          version: queryArg.version,
          confirmOverdraft: queryArg.confirmOverdraft,
        },
      }),
    }),
    review: build.query<ReviewApiResponse, ReviewApiArg>({
      query: () => ({ url: `/api/v1/migration/status` }),
    }),
    confirmImport: build.mutation<
      ConfirmImportApiResponse,
      ConfirmImportApiArg
    >({
      query: (queryArg) => ({
        url: `/api/v1/migration/confirm`,
        method: "POST",
        body: queryArg.confirmation,
      }),
    }),
    getSchedules: build.query<GetSchedulesApiResponse, GetSchedulesApiArg>({
      query: () => ({ url: `/api/v1/schedules` }),
    }),
    createSchedule: build.mutation<
      CreateScheduleApiResponse,
      CreateScheduleApiArg
    >({
      query: (queryArg) => ({
        url: `/api/v1/schedules`,
        method: "POST",
        body: queryArg.terms,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    editSchedule: build.mutation<EditScheduleApiResponse, EditScheduleApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/schedules/${queryArg.id}`,
        method: "PUT",
        body: queryArg.editSchedule,
      }),
    }),
    previewSchedule: build.mutation<
      PreviewScheduleApiResponse,
      PreviewScheduleApiArg
    >({
      query: (queryArg) => ({
        url: `/api/v1/schedules/preview`,
        method: "POST",
        body: queryArg.preview,
      }),
    }),
    getOccurrences: build.query<
      GetOccurrencesApiResponse,
      GetOccurrencesApiArg
    >({
      query: () => ({ url: `/api/v1/occurrences` }),
    }),
    editOccurrence: build.mutation<
      EditOccurrenceApiResponse,
      EditOccurrenceApiArg
    >({
      query: (queryArg) => ({
        url: `/api/v1/occurrences/${queryArg.id}`,
        method: "PUT",
        body: queryArg.exceptionInput,
      }),
    }),
    settle: build.mutation<SettleApiResponse, SettleApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/occurrences/${queryArg.id}/settle`,
        method: "POST",
        body: queryArg.settlement,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    unlink: build.mutation<UnlinkApiResponse, UnlinkApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/occurrences/${queryArg.id}/unlink`,
        method: "POST",
        body: queryArg.unlink,
      }),
    }),
    getMatches: build.query<GetMatchesApiResponse, GetMatchesApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/occurrences/${queryArg.id}/matches`,
      }),
    }),
    getReminders: build.query<GetRemindersApiResponse, GetRemindersApiArg>({
      query: () => ({ url: `/api/v1/reminders` }),
    }),
    putReminders: build.mutation<PutRemindersApiResponse, PutRemindersApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/reminders`,
        method: "PUT",
        body: queryArg.reminders,
      }),
    }),
    setReminder: build.mutation<SetReminderApiResponse, SetReminderApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/occurrences/${queryArg.id}/reminder`,
        method: "POST",
        body: queryArg.reminder,
      }),
    }),
    forecast: build.query<ForecastApiResponse, ForecastApiArg>({
      query: () => ({ url: `/api/v1/forecast` }),
    }),
    scenario: build.mutation<ScenarioApiResponse, ScenarioApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/forecast/scenario`,
        method: "POST",
        body: queryArg.scenario,
      }),
    }),
    budgets: build.query<BudgetsApiResponse, BudgetsApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/budgets`,
        params: {
          month: queryArg.month,
        },
      }),
    }),
    saveLimit: build.mutation<SaveLimitApiResponse, SaveLimitApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/budgets`,
        method: "PUT",
        body: queryArg.limit,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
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
export type GetAccountsApiResponse = /** status 200 Success */ Account[];
export type GetAccountsApiArg = void;
export type CreateAccountApiResponse = /** status 200 Success */ Account;
export type CreateAccountApiArg = {
  "Idempotency-Key": string;
  newAccount: NewAccount;
};
export type GetCategoriesApiResponse = /** status 200 Success */ Category[];
export type GetCategoriesApiArg = void;
export type GetTransactionsApiResponse = /** status 200 Success */ Entry[];
export type GetTransactionsApiArg = void;
export type CreateEntryApiResponse = /** status 200 Success */ Entry;
export type CreateEntryApiArg = {
  "Idempotency-Key": string;
  newEntry: NewEntry;
};
export type EditEntryApiResponse = /** status 200 Success */ Entry;
export type EditEntryApiArg = {
  id: string;
  editEntry: EditEntry;
};
export type DeleteEntryApiResponse = unknown;
export type DeleteEntryApiArg = {
  id: string;
  version: number;
  confirmOverdraft?: boolean;
};
export type ReviewApiResponse = /** status 200 Success */ Review;
export type ReviewApiArg = void;
export type ConfirmImportApiResponse = unknown;
export type ConfirmImportApiArg = {
  confirmation: Confirmation;
};
export type GetSchedulesApiResponse = /** status 200 Success */ Schedule[];
export type GetSchedulesApiArg = void;
export type CreateScheduleApiResponse = /** status 200 Success */ Schedule;
export type CreateScheduleApiArg = {
  "Idempotency-Key": string;
  terms: Terms;
};
export type EditScheduleApiResponse = /** status 200 Success */ Schedule;
export type EditScheduleApiArg = {
  id: string;
  editSchedule: EditSchedule;
};
export type PreviewScheduleApiResponse = /** status 200 Success */ string[];
export type PreviewScheduleApiArg = {
  preview: Preview;
};
export type GetOccurrencesApiResponse = /** status 200 Success */ Occurrence[];
export type GetOccurrencesApiArg = void;
export type EditOccurrenceApiResponse = /** status 200 Success */ Occurrence;
export type EditOccurrenceApiArg = {
  id: string;
  exceptionInput: ExceptionInput;
};
export type SettleApiResponse = /** status 200 Success */ Occurrence;
export type SettleApiArg = {
  id: string;
  "Idempotency-Key": string;
  settlement: Settlement;
};
export type UnlinkApiResponse = /** status 200 Success */ Occurrence;
export type UnlinkApiArg = {
  id: string;
  unlink: Unlink;
};
export type GetMatchesApiResponse = /** status 200 Success */ Entry[];
export type GetMatchesApiArg = {
  id: string;
};
export type GetRemindersApiResponse = /** status 200 Success */ Reminders;
export type GetRemindersApiArg = void;
export type PutRemindersApiResponse = /** status 200 Success */ Reminders;
export type PutRemindersApiArg = {
  reminders: Reminders;
};
export type SetReminderApiResponse = /** status 200 Success */ Occurrence;
export type SetReminderApiArg = {
  id: string;
  reminder: Reminder;
};
export type ForecastApiResponse = /** status 200 Success */ Outlook[];
export type ForecastApiArg = void;
export type ScenarioApiResponse = /** status 200 Success */ Outlook[];
export type ScenarioApiArg = {
  scenario: Scenario;
};
export type BudgetsApiResponse = /** status 200 Success */ Budget[];
export type BudgetsApiArg = {
  month: string;
};
export type SaveLimitApiResponse = /** status 200 Success */ Saved;
export type SaveLimitApiArg = {
  "Idempotency-Key": string;
  limit: Limit;
};
export type Account = {
  id: string;
  currency: string;
  balance: string;
  version: number;
  alias: string;
  lastFour?: string;
  type: "BANK" | "CASH" | "WALLET" | "CARD";
  opening: string;
};
export type NewAccount = {
  alias: string;
  lastFour?: string;
  type: "BANK" | "CASH" | "WALLET" | "CARD";
  opening: string;
};
export type Category = {
  id: string;
  name: string;
};
export type Entry = {
  id: string;
  version: number;
  accountId: string;
  categoryId: string;
  amount: string;
  postedOn: string;
  merchant: string;
  notes: string;
  tags: string[];
};
export type NewEntry = {
  accountId: string;
  categoryId: string;
  amount: string;
  postedOn: string;
  merchant: string;
  notes: string;
  tags: string[];
  confirmOverdraft?: boolean;
};
export type EditEntry = {
  version: number;
  accountId: string;
  categoryId: string;
  amount: string;
  postedOn: string;
  merchant: string;
  notes: string;
  tags: string[];
  confirmOverdraft?: boolean;
};
export type ImportedAccount = {
  id: string;
  alias: string;
  type: string;
  balance: string;
};
export type Review = {
  pending: boolean;
  timeZone: string;
  currency: string;
  accounts: ImportedAccount[];
};
export type ConfirmedAccount = {
  id: string;
  balance: string;
};
export type Confirmation = {
  timeZone: string;
  currency: string;
  accounts: ConfirmedAccount[];
};
export type Schedule = {
  name: string;
  accountId: string;
  categoryId: string;
  amount: string;
  anchor: string;
  frequency: "ONCE" | "WEEKLY" | "FORTNIGHTLY" | "MONTHLY" | "YEARLY";
  tentative: boolean;
  id: string;
  version: number;
  paused: boolean;
};
export type Terms = {
  name: string;
  accountId: string;
  categoryId: string;
  amount: string;
  anchor: string;
  frequency: "ONCE" | "WEEKLY" | "FORTNIGHTLY" | "MONTHLY" | "YEARLY";
  tentative: boolean;
};
export type EditSchedule = {
  name: string;
  accountId: string;
  categoryId: string;
  amount: string;
  anchor: string;
  frequency: "ONCE" | "WEEKLY" | "FORTNIGHTLY" | "MONTHLY" | "YEARLY";
  tentative: boolean;
  version: number;
  paused: boolean;
};
export type Preview = {
  anchor: string;
  frequency: "ONCE" | "WEEKLY" | "FORTNIGHTLY" | "MONTHLY" | "YEARLY";
};
export type Occurrence = {
  id: string;
  scheduleId: string;
  accountId: string;
  categoryId: string;
  name: string;
  amount: string;
  originalDate: string;
  dueDate: string;
  tentative: boolean;
  state: "OPEN" | "SKIPPED" | "PAID";
  version: number;
  transactionId?: string;
  dismissed: boolean;
  snoozeUntil?: string;
  createdPayment: boolean;
};
export type ExceptionInput = {
  version: number;
  dueDate: string;
  amount: string;
  skip: boolean;
};
export type Settlement = {
  version: number;
  transactionId?: string;
  amount?: string;
  postedOn?: string;
  confirmOverdraft?: boolean;
};
export type Unlink = {
  version: number;
  confirmOverdraft?: boolean;
};
export type Reminders = {
  enabled: boolean;
  daysBefore: number;
};
export type Reminder = {
  version: number;
  dismissed: boolean;
  snoozeUntil?: string;
};
export type ForecastEvent = {
  id?: string;
  name: string;
  dueDate: string;
  amount: string;
  balance: string;
};
export type Day = {
  date: string;
  closing: string;
  events: ForecastEvent[];
};
export type Outlook = {
  accountId: string;
  alias: string;
  currency: string;
  posted: string;
  lowest: string;
  lowDate: string;
  shortfall?: string;
  closing: string;
  days: Day[];
};
export type Scenario = {
  accountId: string;
  date: string;
  amount: string;
};
export type Line = {
  id: string;
  categoryId: string;
  date: string;
  name: string;
  amount: string;
  committed: boolean;
};
export type Budget = {
  id: string;
  categoryId?: string;
  name: string;
  currency: string;
  limit: string;
  version: number;
  actual: string;
  committed: string;
  remaining: string;
  items: Line[];
};
export type Saved = {
  id: string;
};
export type Limit = {
  month: string;
  categoryId?: string;
  limit: string;
  version?: number;
};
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
  useGetAccountsQuery,
  useCreateAccountMutation,
  useGetCategoriesQuery,
  useGetTransactionsQuery,
  useCreateEntryMutation,
  useEditEntryMutation,
  useDeleteEntryMutation,
  useReviewQuery,
  useConfirmImportMutation,
  useGetSchedulesQuery,
  useCreateScheduleMutation,
  useEditScheduleMutation,
  usePreviewScheduleMutation,
  useGetOccurrencesQuery,
  useEditOccurrenceMutation,
  useSettleMutation,
  useUnlinkMutation,
  useGetMatchesQuery,
  useGetRemindersQuery,
  usePutRemindersMutation,
  useSetReminderMutation,
  useForecastQuery,
  useScenarioMutation,
  useBudgetsQuery,
  useSaveLimitMutation,
} = injectedRtkApi;
