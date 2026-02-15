import { createContext, useState, useContext, useEffect } from 'react';
import { getFromDB, clearDB, saveToDB } from '../../utils/indexdb';
import { API_BASE_URL } from '../../utils/api';
import forge from 'node-forge';

const AuthContext = createContext();

function masterKeyToBase64(masterKey) {
  if (typeof masterKey === 'string') return forge.util.encode64(masterKey);
  const u8 = new Uint8Array(masterKey);
  return forge.util.encode64(String.fromCharCode(...u8));
}

function base64ToMasterKey(b64) {
  return forge.util.decode64(b64);
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [loading, setLoading] = useState(true);

  const [masterKey, setMasterKey] = useState(null);

  useEffect(() => {
    const initAuth = async () => {
      try {
        const userData = await getFromDB('user_data');
        const storedMasterKey = await getFromDB('master_key');

        if (userData && storedMasterKey) {
          setUser(userData);
          setMasterKey(base64ToMasterKey(storedMasterKey));
          setIsAuthenticated(true);
        } else if (userData) {
          setUser(userData);
          setIsAuthenticated(true);
        }
      } catch (err) {
        console.error("Failed to restore session:", err);
      } finally {
        setLoading(false);
      }
    };
    initAuth();
  }, []);

  const login = async (userData, keys, derivedMasterKey, folders) => {
    const startTime = Date.now();

    await saveToDB('user_data', userData);
    await saveToDB('rsa_public_key', keys.rsa_public_key);
    await saveToDB('rsa_encrypted_private_key', keys.rsa_encrypted_private_key);
    await saveToDB('master_key', masterKeyToBase64(derivedMasterKey));
    if (folders) {
      await saveToDB('root_folder', folders.root_folder);
      await saveToDB('shared_folders', folders.shared_folders);
    }

    setMasterKey(derivedMasterKey);
    setUser(userData);
    setIsAuthenticated(true);

    const minAnimationTime = 4000;
    const elapsedTime = Date.now() - startTime;
    const remainingTime = Math.max(0, minAnimationTime - elapsedTime);

    setTimeout(() => {
      setProcessing(false);
    }, remainingTime);
  };

  const logout = async () => {
    setProcessing(true);
    try {
      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: 'POST',
        credentials: 'include'
      });
    } catch (e) {
      console.error('Server logout failed');
    }

    await clearDB();
    setUser(null);
    setMasterKey(null);
    setIsAuthenticated(false);
    setProcessing(false);
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated, user, masterKey, setMasterKey, login, logout, loading, processing, setProcessing }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);