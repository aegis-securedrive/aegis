import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './components/context/AuthContext';
import { RootHandler } from './components/Shared/RootHandler';
import LandingLayout from './components/Landing/LandingLayout';
import Register from './components/Pages/Register';
import Login from './components/Pages/Login';

const App = () => {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          {/* This single route now handles both Home and Dashboard */}
          <Route path="/" element={<RootHandler />} />
          
          {/* Auth pages remain on their own paths */}
          <Route path="/register" element={<LandingLayout><Register /></LandingLayout>} />
          <Route path="/login" element={<LandingLayout><Login /></LandingLayout>} />
          
          {/* Redirect any old /dashboard links or typos back to root */}
          <Route path="/dashboard" element={<Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
};

export default App;