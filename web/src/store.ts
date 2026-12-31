import { configureStore } from '@reduxjs/toolkit'
import { api } from './api'

export const createStore = () => configureStore({
  devTools: false,
  reducer: { [api.reducerPath]: api.reducer },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware),
})
