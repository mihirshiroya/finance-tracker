// App.js
import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from "react-router-dom";
import { useEffect, useState } from "react";
import Navbar from "./Components/NavBar";
import Overview from "./Components/Overview";
import Transactions from "./Components/Transactions";
import Budgets from "./Components/Budgets";
import Profile from "./Components/Profile";
import RecurringBills from "./Components/RecurringBills";
import RegisterForm from "./Components/Register";
import LoginForm from "./Components/Login";
import { Provider } from "react-redux";
import { store } from "./Store/store";
import { useAuth } from "./Hooks/useAuth";
import { ThemeProvider } from "./Context/ThemeContext";
import Analytics from "./Components/Analytics";

// Protected Route Component - prevents access to protected routes when not authenticated
function ProtectedRoute({ children }) {
  const { isAuthenticated, loading, checkedAuth } = useAuth();
  
  // Show loading while checking authentication OR while still loading
  if (!checkedAuth || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500"></div>
      </div>
    );
  }
  
  // Only redirect after auth check is complete
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

// Auth Route Component - prevents access to login/register when already authenticated
function AuthRoute({ children }) {
  const { isAuthenticated, loading, checkedAuth } = useAuth();
  
  // Show loading while checking authentication OR while still loading
  if (!checkedAuth || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500"></div>
      </div>
    );
  }
  
  // Only redirect after auth check is complete
  return isAuthenticated ? <Navigate to="/" replace /> : children;
}

function AppWrapper() {
  const location = useLocation();
  const { isAuthenticated, checkedAuth } = useAuth();
  const isAuthPage = location.pathname === "/login" || location.pathname === "/register";

  // Show loading screen until auth check is complete
  if (!checkedAuth) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#f6f6f2]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-emerald-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f6f2]">
      {/* Navbar - only show when authenticated and not on auth pages */}
      {!isAuthPage && isAuthenticated && <Navbar />}
      
      <main className={`
        ${!isAuthPage && isAuthenticated ? ' md:pt-0' : ''} 
        ${!isAuthPage && isAuthenticated ? 'pb-[60px] md:pb-4' : ''} 
        p-4 min-h-screen
      `}>
        <Routes>
          {/* Protected Routes - require authentication */}
          <Route 
            path="/" 
            element={
              <ProtectedRoute>
                <Overview />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/transactions" 
            element={
              <ProtectedRoute>
                <Transactions />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/budgets" 
            element={
              <ProtectedRoute>
                <Budgets />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/profile" 
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/analytics" 
            element={
              <ProtectedRoute>
                <Analytics />
              </ProtectedRoute>
            } 
          />
          
          {/* Auth Routes - redirect to dashboard if already authenticated */}
          <Route 
            path="/register" 
            element={
              <AuthRoute>
                <RegisterForm />
              </AuthRoute>
            } 
          />
          <Route 
            path="/login" 
            element={
              <AuthRoute>
                <LoginForm />
              </AuthRoute>
            } 
          />
          
          {/* Catch all route - redirect to appropriate page */}
          <Route 
            path="*" 
            element={<Navigate to={isAuthenticated ? "/" : "/login"} replace />} 
          />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <Provider store={store}>
      <ThemeProvider>
        <Router>
          <AppWrapper />
        </Router>
      </ThemeProvider>
    </Provider>
  );
}