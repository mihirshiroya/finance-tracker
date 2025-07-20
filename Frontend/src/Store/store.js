// store/index.js
import { configureStore } from '@reduxjs/toolkit';
import { authApi } from '../Api/authApi';
import authReducer from '../Slices/authSlice';
import {transactionApi} from '../Api/transactionApi';
import transactionReducer from '../Slices/transactionSlice';
import { budgetApi } from '../Api/budgetApi';
import budgetReducer from '../Slices/budgetSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    transaction: transactionReducer,
    budget: budgetReducer,
    [authApi.reducerPath]: authApi.reducer,
    [transactionApi.reducerPath]: transactionApi.reducer,
    [budgetApi.reducerPath]: budgetApi.reducer
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'],
      },
    }).concat(authApi.middleware).concat(transactionApi.middleware).concat(budgetApi.middleware),
});
