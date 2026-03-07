import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './components/context/AuthContext';
import { RootHandler } from './components/Shared/RootHandler';
import Register from './components/Pages/Register';
import Login from './components/Pages/Login';
import PublicFileDownloadPage from './components/Pages/PublicFileDownloadPage';
import PublicFolderView from './components/Pages/PublicFolderView';
import PrivateSharedView from './components/Dashboard/PrivateSharedView';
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

          <Route 
            path="/share/folder/:folderId" 
            element={<PublicFolderView />} 
          />

          <Route path="/dashboard/shared-folder/:folderId" element={<PrivateSharedView />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
};

export default App;