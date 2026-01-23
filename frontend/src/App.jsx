import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './components/context/AuthContext';
import { RootHandler } from './components/Shared/RootHandler';
import LandingLayout from './components/Landing/LandingLayout';
import Register from './components/Pages/Register';
import Login from './components/Pages/Login';

/**
 * GuestRoute: Prevents authenticated users from accessing Login/Register.
 * they cannot go back until they terminate their session
 */
const GuestRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  
  if (loading) return null; 

  return isAuthenticated ? <Navigate to="/" replace /> : children;
};

const App = () => {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          
          <Route path="/" element={<RootHandler />} />
          
          <Route 
            path="/register" 
            element={
              <GuestRoute>
                <LandingLayout>
                  <Register />
                </LandingLayout>
              </GuestRoute>
            } 
          />
          
          <Route 
            path="/login" 
            element={
              <GuestRoute>
                <LandingLayout>
                  <Login />
                </LandingLayout>
              </GuestRoute>
            } 
          />
          
          <Route path="/dashboard" element={<Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
};

export default App;