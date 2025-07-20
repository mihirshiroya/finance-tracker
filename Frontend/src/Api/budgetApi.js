// store/api/budgetApi.js
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

// Define the base query with authentication
const baseQuery = fetchBaseQuery({
  baseUrl: 'http://localhost:5000/api',
  credentials: 'include',
  prepareHeaders: (headers) => {
    headers.set('Content-Type', 'application/json');
    return headers;
  },
});

export const budgetApi = createApi({
  reducerPath: 'budgetApi',
  baseQuery,
  tagTypes: ['Budget', 'BudgetStats'],
  endpoints: (builder) => ({
    // Get all budgets
    getAllBudgets: builder.query({
      query: ({ page = 1, limit = 12, year } = {}) => ({
        url: '/budgets',
        params: { page, limit, year },
      }),
      providesTags: ['Budget'],
    }),

    // Get budget by month and year
    getBudgetByMonthYear: builder.query({
      query: ({ month, year }) => `/budgets/${month}/${year}`,
      providesTags: (result, error, { month, year }) => [
        { type: 'Budget', id: `${month}-${year}` },
      ],
    }),

    // Create new budget
    createBudget: builder.mutation({
      query: (budgetData) => ({
        url: '/budgets',
        method: 'POST',
        body: budgetData,
      }),
      invalidatesTags: ['Budget', 'BudgetStats'],
    }),

    // Update budget
    updateBudget: builder.mutation({
      query: ({ month, year, ...budgetData }) => ({
        url: `/budgets/${month}/${year}`,
        method: 'PUT',
        body: budgetData,
      }),
      invalidatesTags: (result, error, { month, year }) => [
        { type: 'Budget', id: `${month}-${year}` },
        'Budget',
        'BudgetStats',
      ],
    }),

    // Delete budget
    deleteBudget: builder.mutation({
      query: ({ month, year }) => ({
        url: `/budgets/${month}/${year}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Budget', 'BudgetStats'],
    }),

    // Add category to budget
    addCategory: builder.mutation({
      query: ({ month, year, categoryData }) => ({
        url: `/budgets/${month}/${year}/categories`,
        method: 'POST',
        body: categoryData,
      }),
      invalidatesTags: (result, error, { month, year }) => [
        { type: 'Budget', id: `${month}-${year}` },
        'Budget',
        'BudgetStats',
      ],
    }),

    // Update category spending
    updateCategorySpending: builder.mutation({
      query: ({ month, year, categoryName, spent }) => ({
        url: `/budgets/${month}/${year}/categories/${encodeURIComponent(categoryName)}/spending`,
        method: 'PUT',
        body: { spent },
      }),
      invalidatesTags: (result, error, { month, year }) => [
        { type: 'Budget', id: `${month}-${year}` },
        'Budget',
        'BudgetStats',
      ],
    }),

    // Remove category from budget
    removeCategory: builder.mutation({
      query: ({ month, year, categoryName }) => ({
        url: `/budgets/${month}/${year}/categories/${encodeURIComponent(categoryName)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (result, error, { month, year }) => [
        { type: 'Budget', id: `${month}-${year}` },
        'Budget',
        'BudgetStats',
      ],
    }),

    // Get budget statistics
    getBudgetStats: builder.query({
      query: ({ year } = {}) => ({
        url: '/budgets/stats',
        params: year ? { year } : {},
      }),
      providesTags: ['BudgetStats'],
    }),
  }),
});

// Export hooks for usage in functional components
export const {
  useGetAllBudgetsQuery,
  useGetBudgetByMonthYearQuery,
  useCreateBudgetMutation,
  useUpdateBudgetMutation,
  useDeleteBudgetMutation,
  useAddCategoryMutation,
  useUpdateCategorySpendingMutation,
  useRemoveCategoryMutation,
  useGetBudgetStatsQuery,
} = budgetApi;
