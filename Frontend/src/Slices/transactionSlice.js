// src/store/slices/transactionSlice.js
import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  transactions: [],
  currentTransaction: null,
  selectedTransactions: [],
  filters: {
    category: '',
    type: '',
    dateRange: {
      startDate: null,
      endDate: null,
    },
    amountRange: {
      min: null,
      max: null,
    },
    search: '',
  },
  pagination: {
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  },
  summary: {
    totalIncome: 0,
    totalExpense: 0,
    netAmount: 0,
    transactionCount: 0,
  },
  analytics: {
    period: '30d',
    data: null,
    dateRange: null,
  },
  loading: false,
  error: null,
};

const transactionSlice = createSlice({
  name: 'transaction',
  initialState,
  reducers: {
    // Set current transaction
    setCurrentTransaction: (state, action) => {
      state.currentTransaction = action.payload;
    },

    // Clear current transaction
    clearCurrentTransaction: (state) => {
      state.currentTransaction = null;
    },

    // Set selected transactions for bulk operations
    setSelectedTransactions: (state, action) => {
      state.selectedTransactions = action.payload;
    },

    // Add transaction to selected list
    addToSelectedTransactions: (state, action) => {
      const transactionId = action.payload;
      if (!state.selectedTransactions.includes(transactionId)) {
        state.selectedTransactions.push(transactionId);
      }
    },

    // Remove transaction from selected list
    removeFromSelectedTransactions: (state, action) => {
      const transactionId = action.payload;
      state.selectedTransactions = state.selectedTransactions.filter(
        id => id !== transactionId
      );
    },

    // Clear selected transactions
    clearSelectedTransactions: (state) => {
      state.selectedTransactions = [];
    },

    // Toggle transaction selection
    toggleTransactionSelection: (state, action) => {
      const transactionId = action.payload;
      const index = state.selectedTransactions.indexOf(transactionId);
      
      if (index === -1) {
        state.selectedTransactions.push(transactionId);
      } else {
        state.selectedTransactions.splice(index, 1);
      }
    },

    // Select all transactions
    selectAllTransactions: (state) => {
      state.selectedTransactions = state.transactions.map(transaction => transaction._id);
    },

    // Update filters
    updateFilters: (state, action) => {
      state.filters = {
        ...state.filters,
        ...action.payload,
      };
    },

    // Reset filters
    resetFilters: (state) => {
      state.filters = initialState.filters;
    },

    // Set date range filter
    setDateRangeFilter: (state, action) => {
      state.filters.dateRange = action.payload;
    },

    // Set amount range filter
    setAmountRangeFilter: (state, action) => {
      state.filters.amountRange = action.payload;
    },

    // Set search filter
    setSearchFilter: (state, action) => {
      state.filters.search = action.payload;
    },

    // Set category filter
    setCategoryFilter: (state, action) => {
      state.filters.category = action.payload;
    },

    // Set type filter
    setTypeFilter: (state, action) => {
      state.filters.type = action.payload;
    },

    // Update pagination
    updatePagination: (state, action) => {
      state.pagination = {
        ...state.pagination,
        ...action.payload,
      };
    },

    // Set current page
    setCurrentPage: (state, action) => {
      state.pagination.page = action.payload;
    },

    // Set page limit
    setPageLimit: (state, action) => {
      state.pagination.limit = action.payload;
    },

    // Update summary
    updateSummary: (state, action) => {
      state.summary = {
        ...state.summary,
        ...action.payload,
      };
    },

    // Update analytics
    updateAnalytics: (state, action) => {
      state.analytics = {
        ...state.analytics,
        ...action.payload,
      };
    },

    // Set analytics period
    setAnalyticsPeriod: (state, action) => {
      state.analytics.period = action.payload;
    },

    // Set loading state
    setLoading: (state, action) => {
      state.loading = action.payload;
    },

    // Set error state
    setError: (state, action) => {
      state.error = action.payload;
    },

    // Clear error
    clearError: (state) => {
      state.error = null;
    },

    // Reset transaction state
    resetTransactionState: (state) => {
      return initialState;
    },

    // Add transaction to local state (optimistic update)
    addTransactionOptimistic: (state, action) => {
      state.transactions.unshift(action.payload);
      state.summary.transactionCount += 1;
      
      // Update summary based on transaction type
      if (action.payload.type === 'income') {
        state.summary.totalIncome += action.payload.amount;
      } else {
        state.summary.totalExpense += action.payload.amount;
      }
      state.summary.netAmount = state.summary.totalIncome - state.summary.totalExpense;
    },

    // Update transaction in local state (optimistic update)
    updateTransactionOptimistic: (state, action) => {
      const { id, ...updateData } = action.payload;
      const index = state.transactions.findIndex(transaction => transaction._id === id);
      
      if (index !== -1) {
        const oldTransaction = state.transactions[index];
        const updatedTransaction = { ...oldTransaction, ...updateData };
        
        state.transactions[index] = updatedTransaction;
        
        // Update summary if amount or type changed
        if (oldTransaction.amount !== updatedTransaction.amount || 
            oldTransaction.type !== updatedTransaction.type) {
          
          // Remove old transaction from summary
          if (oldTransaction.type === 'income') {
            state.summary.totalIncome -= oldTransaction.amount;
          } else {
            state.summary.totalExpense -= oldTransaction.amount;
          }
          
          // Add updated transaction to summary
          if (updatedTransaction.type === 'income') {
            state.summary.totalIncome += updatedTransaction.amount;
          } else {
            state.summary.totalExpense += updatedTransaction.amount;
          }
          
          state.summary.netAmount = state.summary.totalIncome - state.summary.totalExpense;
        }
        
        // Update current transaction if it's the same
        if (state.currentTransaction?._id === id) {
          state.currentTransaction = updatedTransaction;
        }
      }
    },

    // Remove transaction from local state (optimistic update)
    removeTransactionOptimistic: (state, action) => {
      const transactionId = action.payload;
      const index = state.transactions.findIndex(transaction => transaction._id === transactionId);
      
      if (index !== -1) {
        const transaction = state.transactions[index];
        
        // Update summary
        if (transaction.type === 'income') {
          state.summary.totalIncome -= transaction.amount;
        } else {
          state.summary.totalExpense -= transaction.amount;
        }
        state.summary.netAmount = state.summary.totalIncome - state.summary.totalExpense;
        state.summary.transactionCount -= 1;
        
        // Remove from transactions array
        state.transactions.splice(index, 1);
        
        // Remove from selected transactions if present
        state.selectedTransactions = state.selectedTransactions.filter(
          id => id !== transactionId
        );
        
        // Clear current transaction if it's the same
        if (state.currentTransaction?._id === transactionId) {
          state.currentTransaction = null;
        }
      }
    },

    // Remove multiple transactions (bulk delete optimistic update)
    removeTransactionsOptimistic: (state, action) => {
      const transactionIds = action.payload;
      
      transactionIds.forEach(transactionId => {
        const index = state.transactions.findIndex(transaction => transaction._id === transactionId);
        
        if (index !== -1) {
          const transaction = state.transactions[index];
          
          // Update summary
          if (transaction.type === 'income') {
            state.summary.totalIncome -= transaction.amount;
          } else {
            state.summary.totalExpense -= transaction.amount;
          }
          state.summary.transactionCount -= 1;
          
          // Remove from transactions array
          state.transactions.splice(index, 1);
        }
      });
      
      // Recalculate net amount
      state.summary.netAmount = state.summary.totalIncome - state.summary.totalExpense;
      
      // Clear selected transactions
      state.selectedTransactions = [];
      
      // Clear current transaction if it was deleted
      if (state.currentTransaction && transactionIds.includes(state.currentTransaction._id)) {
        state.currentTransaction = null;
      }
    },
  },
});

export const {
  setCurrentTransaction,
  clearCurrentTransaction,
  setSelectedTransactions,
  addToSelectedTransactions,
  removeFromSelectedTransactions,
  clearSelectedTransactions,
  toggleTransactionSelection,
  selectAllTransactions,
  updateFilters,
  resetFilters,
  setDateRangeFilter,
  setAmountRangeFilter,
  setSearchFilter,
  setCategoryFilter,
  setTypeFilter,
  updatePagination,
  setCurrentPage,
  setPageLimit,
  updateSummary,
  updateAnalytics,
  setAnalyticsPeriod,
  setLoading,
  setError,
  clearError,
  resetTransactionState,
  addTransactionOptimistic,
  updateTransactionOptimistic,
  removeTransactionOptimistic,
  removeTransactionsOptimistic,
} = transactionSlice.actions;

export default transactionSlice.reducer;