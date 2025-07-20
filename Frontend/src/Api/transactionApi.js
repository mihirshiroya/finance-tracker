// src/store/api/transactionApi.js
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

// Base query with auth token
const baseQuery = fetchBaseQuery({
  baseUrl: 'http://localhost:5000/api/txn',
  credentials: 'include',
  prepareHeaders: (headers) => {
    headers.set('Content-Type', 'application/json');
    return headers;
  },
});

export const transactionApi = createApi({
  reducerPath: 'transactionApi',
  baseQuery,
  tagTypes: ['Transaction', 'TransactionAnalytics'],
  endpoints: (builder) => ({
    // Create Transaction
    createTransaction: builder.mutation({
      query: (transactionData) => ({
        url: '/',
        method: 'POST',
        body: transactionData,
      }),
      invalidatesTags: ['Transaction', 'TransactionAnalytics'],
      transformResponse: (response) => response.transaction,
    }),

    // Get All Transactions
    getAllTransactions: builder.query({
      query: (params = {}) => {
        const queryParams = new URLSearchParams();
        
        // Add all valid parameters
        Object.entries(params).forEach(([key, value]) => {
          if (value !== undefined && value !== null && value !== '') {
            queryParams.append(key, value);
          }
        });

        return {
          url: `/?${queryParams.toString()}`,
          method: 'GET',
        };
      },
      providesTags: (result) =>
        result?.transactions
          ? [
              ...result.transactions.map(({ _id }) => ({ type: 'Transaction', id: _id })),
              { type: 'Transaction', id: 'LIST' },
            ]
          : [{ type: 'Transaction', id: 'LIST' }],
      transformResponse: (response) => ({
        transactions: response.transactions,
        pagination: response.pagination,
        summary: response.summary,
      }),
    }),

    // Get Single Transaction
    getTransaction: builder.query({
      query: (id) => `/${id}`,
      providesTags: (result, error, id) => [{ type: 'Transaction', id }],
      transformResponse: (response) => response.transaction,
    }),

    getTransactionAll: builder.query({
      query: () => '/all',
      providesTags: (result) =>
        result?.transactions
          ? [
              ...result.transactions.map(({ _id }) => ({ type: 'Transaction', id: _id })),
              { type: 'Transaction', id: 'LIST' },
            ]
          : [{ type: 'Transaction', id: 'LIST' }],
      transformResponse: (response) => ({
        transactions: response.transactions,
      }),
     
    }),
    // Update Transaction
    updateTransaction: builder.mutation({
      query: ({ id, ...updateData }) => ({
        url: `/${id}`,
        method: 'PUT',
        body: updateData,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'Transaction', id },
        { type: 'Transaction', id: 'LIST' },
        'TransactionAnalytics',
      ],
      transformResponse: (response) => response.transaction,
    }),

    // Delete Transaction
    deleteTransaction: builder.mutation({
      query: (id) => ({
        url: `/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: (result, error, id) => [
        { type: 'Transaction', id },
        { type: 'Transaction', id: 'LIST' },
        'TransactionAnalytics',
      ],
    }),

    // Get Transaction Analytics
    getTransactionAnalytics: builder.query({
      query: (period = '30d') => `/analytics?period=${period}`,
      providesTags: ['TransactionAnalytics'],
      transformResponse: (response) => ({
        analytics: response.analytics,
        period: response.period,
        dateRange: response.dateRange,
      }),
    }),

    // Get Transactions by Category
    getTransactionsByCategory: builder.query({
      query: ({ category, ...params }) => {
        const queryParams = new URLSearchParams();
        Object.entries(params).forEach(([key, value]) => {
          if (value !== undefined && value !== null && value !== '') {
            queryParams.append(key, value);
          }
        });

        return {
          url: `/category/${category}?${queryParams.toString()}`,
          method: 'GET',
        };
      },
      providesTags: (result, error, { category }) => [
        { type: 'Transaction', id: `category-${category}` },
      ],
      transformResponse: (response) => ({
        transactions: response.transactions,
        pagination: response.pagination,
        summary: response.summary,
      }),
    }),

    // Get Transactions by Type
    getTransactionsByType: builder.query({
      query: ({ type, ...params }) => {
        const queryParams = new URLSearchParams();
        Object.entries(params).forEach(([key, value]) => {
          if (value !== undefined && value !== null && value !== '') {
            queryParams.append(key, value);
          }
        });

        return {
          url: `/type/${type}?${queryParams.toString()}`,
          method: 'GET',
        };
      },
      providesTags: (result, error, { type }) => [
        { type: 'Transaction', id: `type-${type}` },
      ],
      transformResponse: (response) => ({
        transactions: response.transactions,
        pagination: response.pagination,
        summary: response.summary,
      }),
    }),

    // Bulk Delete Transactions
    bulkDeleteTransactions: builder.mutation({
      query: (ids) => ({
        url: `/bulk/${ids.join(',')}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Transaction', 'TransactionAnalytics'],
    }),
  }),
});

export const {
  useCreateTransactionMutation,
  useGetTransactionQuery,
  useGetAllTransactionsQuery,
  useGetTransactionAllQuery,
  useUpdateTransactionMutation,
  useDeleteTransactionMutation,
  useGetTransactionAnalyticsQuery,
  useGetTransactionsByCategoryQuery,
  useGetTransactionsByTypeQuery,
  useBulkDeleteTransactionsMutation,
  useLazyGetAllTransactionsQuery,
  useLazyGetTransactionAnalyticsQuery,
} = transactionApi;