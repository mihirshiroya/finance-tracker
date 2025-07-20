// store/slices/budgetSlice.js
import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  currentBudget: null,
  selectedMonth: new Date().getMonth() + 1,
  selectedYear: new Date().getFullYear(),
  totalBudget: 0,
  categories: [],
  isLoading: false,
  error: null,
  // UI state
  modals: {
    isAdjustModalOpen: false,
    isCategoryModalOpen: false,
    isAddCategoryModalOpen: false,
  },
  tempValues: {
    tempBudget: 0,
    editedCategories: [],
    newCategoryName: '',
    newCategoryLimit: '',
  },
};

const budgetSlice = createSlice({
  name: 'budget',
  initialState,
  reducers: {
    // Date selection
    setSelectedMonth: (state, action) => {
      state.selectedMonth = action.payload;
    },
    setSelectedYear: (state, action) => {
      state.selectedYear = action.payload;
    },
    
    // Budget data
    setBudgetData: (state, action) => {
      const { totalBudget, categories } = action.payload;
      state.totalBudget = totalBudget;
      state.categories = categories;
      state.currentBudget = action.payload;
    },
    
    updateCategorySpent: (state, action) => {
      const { categoryIndex, spent } = action.payload;
      if (state.categories[categoryIndex]) {
        state.categories[categoryIndex].spent = spent;
      }
    },
    
    // Modal states
    setAdjustModalOpen: (state, action) => {
      state.modals.isAdjustModalOpen = action.payload;
      if (action.payload) {
        state.tempValues.tempBudget = state.totalBudget;
      }
    },
    
    setCategoryModalOpen: (state, action) => {
      state.modals.isCategoryModalOpen = action.payload;
      if (action.payload) {
        state.tempValues.editedCategories = [...state.categories];
      }
    },
    
    setAddCategoryModalOpen: (state, action) => {
      state.modals.isAddCategoryModalOpen = action.payload;
      if (!action.payload) {
        state.tempValues.newCategoryName = '';
        state.tempValues.newCategoryLimit = '';
      }
    },
    
    // Temporary values
    setTempBudget: (state, action) => {
      state.tempValues.tempBudget = action.payload;
    },
    
    setEditedCategories: (state, action) => {
      state.tempValues.editedCategories = action.payload;
    },
    
    setNewCategoryName: (state, action) => {
      state.tempValues.newCategoryName = action.payload;
    },
    
    setNewCategoryLimit: (state, action) => {
      state.tempValues.newCategoryLimit = action.payload;
    },
    
    // Loading and error states
    setLoading: (state, action) => {
      state.isLoading = action.payload;
    },
    
    setError: (state, action) => {
      state.error = action.payload;
    },
    
    clearError: (state) => {
      state.error = null;
    },
    
    // Reset state
    resetBudgetState: (state) => {
      return { ...initialState };
    },
  },
});

export const {
  setSelectedMonth,
  setSelectedYear,
  setBudgetData,
  updateCategorySpent,
  setAdjustModalOpen,
  setCategoryModalOpen,
  setAddCategoryModalOpen,
  setTempBudget,
  setEditedCategories,
  setNewCategoryName,
  setNewCategoryLimit,
  setLoading,
  setError,
  clearError,
  resetBudgetState,
} = budgetSlice.actions;

export default budgetSlice.reducer;

// Selectors
export const selectBudgetState = (state) => state.budget;
export const selectCurrentBudget = (state) => state.budget.currentBudget;
export const selectCategories = (state) => state.budget.categories;
export const selectTotalBudget = (state) => state.budget.totalBudget;
export const selectSelectedMonth = (state) => state.budget.selectedMonth;
export const selectSelectedYear = (state) => state.budget.selectedYear;
export const selectModals = (state) => state.budget.modals;
export const selectTempValues = (state) => state.budget.tempValues;
export const selectIsLoading = (state) => state.budget.isLoading;
export const selectError = (state) => state.budget.error;

// Computed selectors
export const selectTotalSpent = (state) => {
    console.log("Total Spent:", state.budget.categories);
  return state.budget.categories.reduce((sum, cat) => sum + cat.spent, 0);
};

export const selectRemainingBudget = (state) => {
  const totalSpent = selectTotalSpent(state);
  return state.budget.totalBudget - totalSpent;
};

export const selectBudgetAlerts = (state) => {
  const alerts = [];
  
  state.budget.categories.forEach((cat) => {
    const percentUsed = (cat.spent / cat.limit) * 100;
    
    if (percentUsed > 100) {
      alerts.push({
        message: `${cat.name} budget overspent by $${(cat.spent - cat.limit).toFixed(2)}`,
        time: 'Now',
        type: 'error',
      });
    } else if (percentUsed >= 80) {
      alerts.push({
        message: `${cat.name} budget ${Math.floor(percentUsed)}% used`,
        time: 'Now',
        type: 'warning',
      });
    }
  });
  
  return alerts;
};