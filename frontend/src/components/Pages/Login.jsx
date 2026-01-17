import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { hashPassword } from '../../utils/auth_crypto'; 
import { API_BASE_URL , getHeaders} from '../../utils/api';
import forge from "node-forge";

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const navigate = useNavigate();
  const { login } = useAuth();

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      // 1. Re-derive the Master Key and Auth Hash locally from user credentials
      // This ensures we have the masterKey to decrypt the vault after logging in
      const { masterKey, authHash } = await hashPassword(email, password);
      
      // 2. Send the authHash to the Backend for verification
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ 
          email: email, 
          auth_hash: forge.util.encode64(authHash) 
        }),
        credentials: 'include'
      });

      const data = await response.json();

      if (response.ok) {
        // 3. STORAGE: Save sensitive data to IndexedDB
        // We store the masterKey locally so we don't have to ask for the password agai
        // 4. Update the AuthContext state
        await login(data.user, data.keys, masterKey);
        
        // 5. Navigate to protected dashboard
        navigate('/dashboard');
      } else {
        setError(data.detail || "Authentication failed. Check your credentials.");
      }
    } catch (err) {
      console.error("Login Error:", err);
      setError("A system error occurred during verification.");
    } finally { 
      setLoading(false); 
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen px-6">
      <div className="w-full max-w-md bg-slate-900/40 backdrop-blur-2xl p-10 rounded-[2.5rem] border border-white/5 shadow-2xl relative overflow-hidden">
        
        {/* Loading Overlay */}
        {loading && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-sm">
            <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-blue-400 font-black tracking-widest text-xs uppercase animate-pulse">
              Verifying Identity...
            </p>
          </div>
        )}

        <h2 className="text-4xl font-black text-white mb-2 uppercase tracking-tight">Access Vault</h2>
        <p className="text-slate-400 mb-8 text-sm font-medium">Verification Required to Decrypt Identity.</p>
        
        {error && (
          <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs font-bold uppercase tracking-wider">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-1">
            <label className="text-[10px] font-black text-blue-400 uppercase tracking-[0.2em] ml-2">Email</label>
            <input 
              type="email" 
              placeholder="operator@aegis.sys"
              required
              className="w-full bg-slate-950/50 border border-white/5 rounded-2xl px-6 py-4 text-white focus:border-blue-500/50 outline-none transition-all"
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-black text-blue-400 uppercase tracking-[0.2em] ml-2">Passcode</label>
            <input 
              type="password" 
              placeholder="••••••••"
              required
              className="w-full bg-slate-950/50 border border-white/5 rounded-2xl px-6 py-4 text-white focus:border-blue-500/50 outline-none transition-all"
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button 
            type="submit" 
            disabled={loading}
            className="w-full py-5 mt-4 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl font-black text-lg transition-all shadow-lg shadow-blue-600/20 active:scale-95 uppercase tracking-widest cursor-pointer disabled:opacity-50"
          >
            Unlock Vault
          </button>
        </form>

        <button 
          onClick={() => navigate('/register')} 
          className="w-full mt-8 text-slate-500 font-bold hover:text-blue-400 transition-colors text-xs uppercase tracking-widest cursor-pointer"
        >
          New Operator? Register Identity
        </button>
      </div>
    </div>
  );
};

export default Login;