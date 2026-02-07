import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './components/context/AuthContext';
import { RootHandler } from './components/Shared/RootHandler';
import Register from './components/Pages/Register';
import Login from './components/Pages/Login';
import PublicFileDownloadPage from './components/Pages/PublicFileDownloadPage';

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
                  <Register />
              </GuestRoute>
            } 
          />
          
          <Route 
            path="/login" 
            element={
              <GuestRoute>
                  <Login />
              </GuestRoute>
            } 
          />
          
          <Route path="/dashboard/:vaultType" element={<RootHandler />} />
          <Route path="/dashboard" element={<Navigate to="/dashboard/root" replace />} />

          <Route 
            path="/public/download/:folderFileId" 
            element={<PublicFileDownloadPage />} 
          />
        </Routes>
      </Router>
    </AuthProvider>
  );
};

export default App;