import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { hashPassword } from '../../utils/auth_crypto'; 
import { API_BASE_URL, getHeaders } from '../../utils/api';
import forge from "node-forge";
import AegisLoader from '../Shared/AegisLoader';
import LandingLayout from '../Landing/LandingLayout';
import Navbar from '../Landing/Navbar';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState('idle');
  const [error, setError] = useState('');
  
  const navigate = useNavigate();
  const { login } = useAuth();

  const handleLogin = async (e) => {
  e.preventDefault();
  
  setStage('processing');
  setLoading(true);
  setError('');

  const startTime = Date.now();

  await new Promise(resolve => setTimeout(resolve, 50));

  try {
    const { masterKey, authHash } = await hashPassword(email, password);
    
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
      await login(data.user, data.keys, masterKey);
      
      const elapsedTime = Date.now() - startTime;
      const remainingTime = Math.max(0, 4000 - elapsedTime);
      
      setTimeout(() => {
        setStage('idle');
        navigate('/', { replace: true });
      }, remainingTime);
    } else {
      setError(data.detail || "AUTHENTICATION FAILED. CHECK CREDENTIALS.");
      setStage('idle'); 
    }
  } catch (err) {
    console.error("Login Error:", err);
    setError("A SYSTEM ERROR OCCURRED DURING VERIFICATION.");
    setStage('idle'); //stops the animation
  } finally { 
    setLoading(false); 
  }
};

  return (
    <LandingLayout>
      <Navbar />
      <div className="flex items-center justify-center min-h-screen pt-24 pb-12 px-6 font-['Outfit'] selection:bg-[#b5172c]/30">
        
        {stage === 'processing' && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">

            <div className="absolute inset-0 bg-[#0a0a0a]" />
            <div className="absolute inset-0 bg-gradient-to-b from-[#b5172c]/10 via-transparent to-transparent" />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-[#b5172c]/15 via-transparent to-transparent animate-pulse" />
            
            <div className="absolute inset-0 border-[1px] border-[#b5172c]/30 shadow-[0_0_80px_30px_rgba(181,23,44,0.15)]" />
            
            <div className="relative z-10 flex flex-col items-center justify-center w-full">

              <div className="mb-12 transform scale-110">
                <AegisLoader />
              </div>
              
              <div className="text-center space-y-6">
                <div className="space-y-3">
                  <p className="text-[#b5172c] font-black text-sm tracking-[0.5em] uppercase animate-pulse">
                    Decrypting Identity
                  </p>
                  <p className="text-white font-mono text-base font-bold tracking-[0.3em] uppercase">
                    RSA_4096_VAULT_ACCESS...
                  </p>
                </div>
                
                <div className="space-y-2 pt-4 border-t border-[#b5172c]/20">
                  <p className="text-[#cccccc] text-xs font-bold tracking-widest">
                    VERIFYING CREDENTIALS...
                  </p>
                  
                  <p className="text-[#505050] text-[11px] font-bold tracking-widest mt-6 pt-4 border-t border-[#333333]">
                    DO NOT CLOSE OR REFRESH THIS WINDOW
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* --- MAIN LOGIN CARD --- */}
        <div className={`w-full max-w-md bg-[#1e1e1e] border border-[#333333] p-10 relative rounded-none shadow-[0_20px_50px_rgba(0,0,0,0.9)] overflow-hidden z-10 transition-all duration-500 ${stage !== 'idle' ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100'}`}>
          <div className="flex items-center gap-3 mb-8 border-b border-[#333333] pb-6">
            <img src="../public/aegis-block.png" alt="AEGIS Logo" className="w-12 h-12 object-contain" />
            <span className="text-[15px] font-black tracking-[0.1em] text-white uppercase">AEGIS // ACCESS</span>
          </div>

          <h2 className="text-4xl font-black text-white mb-2 uppercase tracking-[0.1em]">Access Vault</h2>
          <p className="text-[#A0A0A0] mb-10 text-[10px] font-black uppercase tracking-[0.2em]">
            Verification Required to Decrypt Identity.
          </p>
          
          {error && (
            <div className="mb-6 p-4 bg-[#b5172c]/10 border border-[#b5172c]/30 text-[#b5172c] text-[10px] font-black uppercase tracking-widest">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-2">
              <label className="text-[11px] font-black text-[#e0e0e0] uppercase tracking-[0.2em] ml-1">Identification</label>
              <input 
                type="email" 
                placeholder="operator@aegis.sys"
                required
                className="w-full bg-[#1A1A1A] hover:border-[#b5172c] border border-[#333333] rounded-none px-4 py-4 text-[#FFFFFF] placeholder:text-[#757780] focus:border-[#b5172c] outline-none text-sm font-black tracking-[0.1em] transition-all"
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-black text-[#e0e0e0] uppercase tracking-[0.2em] ml-1">Passcode</label>
              <input 
                type="password" 
                required
                className="w-full bg-[#1A1A1A] hover:border-[#b5172c] border border-[#333333] rounded-none px-4 py-4 text-[#FFFFFF] placeholder:text-[#757780] focus:border-[#b5172c] outline-none text-sm font-black tracking-[0.1em] transition-all"
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button 
              type="submit" 
              disabled={loading}
              className="w-full py-5 mt-6 bg-[#b5172c] hover:bg-[#8B1222] text-white rounded-none font-black text-sm transition-all uppercase tracking-[0.3em] border-b-4 border-[#710f1c] active:translate-y-1 cursor-pointer"
            >
              <span className="relative z-10">{loading ? "VERIFYING..." : "Unlock Vault"}</span>
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
            </button>
          </form>

          <button 
            onClick={() => navigate('/register')} 
            className="w-full mt-10 text-[#505258] font-black hover:text-[#FFFFFF] hover:underline decoration-[#b5172c] underline-offset-10 transition-colors text-[10px] uppercase tracking-widest cursor-pointer border-t border-[#333333] pt-6"
          >
            New Operator? <span className="text-[#b5172c] ">Register Identity</span>
          </button>
        </div>
      </div>
    </LandingLayout>
  );
};

export default Login;