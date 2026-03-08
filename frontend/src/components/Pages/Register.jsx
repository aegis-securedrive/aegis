import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL, getHeaders } from '../../utils/api';
import { initiateRegistration } from '../../utils/auth_crypto';
import AegisLoader from '../Shared/AegisLoader';
import LandingLayout from '../Landing/LandingLayout';
import Navbar from '../Landing/Navbar';

const Register = () => {
  const navigate = useNavigate();
  const [stage, setStage] = useState('idle');
  const [formData, setFormData] = useState({ email: '', username: '', password: '', confirmPassword: '' });
  const [status, setStatus] = useState({ error: '' });

  // --- THE FIX: Real-time Password Validation Requirements ---
  const requirements = {
    length: formData.password.length >= 8,
    uppercase: /[A-Z]/.test(formData.password),
    lowercase: /[a-z]/.test(formData.password),
    number: /[0-9]/.test(formData.password),
    special: /[@$!%*?&#^_-]/.test(formData.password),
  };

  const isPasswordValid = Object.values(requirements).every(Boolean);
  const passwordsMatch = formData.password === formData.confirmPassword && formData.password.length > 0;
  const isFormValid = formData.email && formData.username && isPasswordValid && passwordsMatch;

  const handleRegister = async (e) => {
    e.preventDefault();
    const startTime = Date.now();

    if (!isPasswordValid) {
      return setStatus({ error: "PROTOCOL ERROR: PASSWORD DOES NOT MEET SECURITY REQUIREMENTS" });
    }
    if (!passwordsMatch) {
      return setStatus({ error: "PROTOCOL ERROR: PASSWORDS DO NOT MATCH" });
    }

    setStage('processing');
    setStatus({ error: '' });

    // Yield to let the loader mount and start animating
    await new Promise(r => setTimeout(r, 150));

    try {
      const vaultData = await initiateRegistration(formData.email, formData.password);

      const payload = {
        email: formData.email,
        username: formData.username,
        auth_hash: vaultData.authHash,
        rsa_public_key: vaultData.rsa_public_key,
        rsa_encrypted_private_key: JSON.stringify(vaultData.rsa_encrypted_private_key),
        encrypted_root_folder_key: JSON.stringify(vaultData.encrypted_root_folder_key),
        encrypted_shared_folder_key: JSON.stringify(vaultData.encrypted_shared_folder_key)
      };

      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });

      if (!response.ok) throw new Error("INIT SEQUENCE FAILED");

      const elapsedTime = Date.now() - startTime;
      const remainingTime = Math.max(0, 4000 - elapsedTime);

      setTimeout(() => {
        setStage('idle');
        navigate("/login");
      }, remainingTime);

    } catch (err) {
      setStage('idle');
      setStatus({ error: err.message.toUpperCase() });
    }
  };

  return (
    <LandingLayout>
      {/* 1. CONTENT BLUR ZONE: Applies your App.css blur when processing */}
      <div className={`transition-all duration-700 ${stage === 'processing' ? 'content-blur-zone' : ''}`}>
        <Navbar />
        <div className="relative flex items-center justify-center min-h-screen pt-24 pb-12 px-6 font-['Outfit'] overflow-hidden">

          {/* MAIN REGISTER CARD: Updated to Glassmorphism */}
          <div className={`w-full max-w-md bg-[#1e1e1e]/80 backdrop-blur-md border border-[#333333] relative rounded-none shadow-[0_20px_50px_rgba(0,0,0,0.9)] overflow-hidden z-10 transition-all duration-500 ${stage !== 'idle' ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100'}`}>
            <div className="p-10">
              <div className="flex items-center gap-3 mb-8 border-b border-[#333333] pb-6">
                <img src="/aegis-block.png" alt="AEGIS Logo" className="w-12 h-12 object-contain" />
                <span className="text-[15px] font-black tracking-[0.2em] text-white uppercase">AEGIS</span>
              </div>

              <h2 className="text-4xl font-black text-white mb-2 uppercase tracking-[0.15em]">Register</h2>
              <p className="text-[#A0A0A0] mb-10 text-[10px] font-black uppercase tracking-[0.2em]">
                Create your account.
              </p>

              <form onSubmit={handleRegister} className="space-y-6">
                {status.error && (
                  <div className="p-4 bg-[#b5172c]/10 border border-[#b5172c]/30 text-[#b5172c] text-[10px] font-black uppercase tracking-widest">
                    {status.error}
                  </div>
                )}

                <div className="space-y-2">
                  <label className="text-[11px] font-black text-[#e0e0e0] uppercase tracking-[0.2em] ml-1">Email Address</label>
                  <input
                    type="email" required placeholder="operator@aegis.sys"
                    value={formData.email}
                    className="w-full bg-[#1A1A1A]/60 border border-[#333333] px-4 py-4 text-white focus:border-[#b5172c] outline-none text-sm tracking-widest transition-all"
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-black text-[#e0e0e0] uppercase tracking-[0.2em] ml-1">UserName</label>
                  <input
                    type="text" required placeholder="username"
                    value={formData.username}
                    className="w-full bg-[#1A1A1A]/60 border border-[#333333] px-4 py-4 text-white focus:border-[#b5172c] outline-none text-sm tracking-widest transition-all"
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-black text-[#e0e0e0] uppercase tracking-[0.2em] ml-1">Password</label>
                  <input
                    type="password" required
                    value={formData.password}
                    className="w-full bg-[#1A1A1A]/60 border border-[#333333] px-4 py-4 text-white focus:border-[#b5172c] outline-none text-xs tracking-widest transition-all"
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  />
                  {/* REAL-TIME PASSWORD CHECKLIST */}
                  {formData.password.length > 0 && (
                    <div className="pt-2 pl-1 space-y-1 text-[9px] font-bold uppercase tracking-widest">
                      <p className={`transition-colors duration-300 ${requirements.length ? "text-green-500" : "text-[#757780]"}`}>
                        {requirements.length ? '✓' : '○'} 8+ Characters
                      </p>
                      <p className={`transition-colors duration-300 ${requirements.uppercase ? "text-green-500" : "text-[#757780]"}`}>
                        {requirements.uppercase ? '✓' : '○'} 1 Uppercase Letter
                      </p>
                      <p className={`transition-colors duration-300 ${requirements.lowercase ? "text-green-500" : "text-[#757780]"}`}>
                        {requirements.lowercase ? '✓' : '○'} 1 Lowercase Letter
                      </p>
                      <p className={`transition-colors duration-300 ${requirements.number ? "text-green-500" : "text-[#757780]"}`}>
                        {requirements.number ? '✓' : '○'} 1 Number
                      </p>
                      <p className={`transition-colors duration-300 ${requirements.special ? "text-green-500" : "text-[#757780]"}`}>
                        {requirements.special ? '✓' : '○'} 1 Special Character
                      </p>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-black text-[#e0e0e0] uppercase tracking-[0.2em] ml-1">Confirm Password</label>
                  <input
                    type="password" required
                    value={formData.confirmPassword}
                    className="w-full bg-[#1A1A1A]/60 border border-[#333333] px-4 py-4 text-white focus:border-[#b5172c] outline-none text-xs tracking-widest transition-all"
                    onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  />
                </div>

                <button
                  type="submit"
                  disabled={!isFormValid}
                  className={`w-full py-5 mt-6 font-black text-sm transition-all uppercase tracking-[0.3em] border-b-4 active:translate-y-1 ${
                    isFormValid 
                      ? "bg-[#b5172c] hover:bg-[#8B1222] text-white border-[#710f1c] cursor-pointer" 
                      : "bg-[#333333] text-[#757780] border-[#1a1a1a] cursor-not-allowed"
                  }`}
                >
                  <span className="relative z-10">Sign Up</span>
                </button>
              </form>

              <button
                onClick={() => navigate('/login')}
                className="w-full mt-10 text-[#505258] font-black hover:text-[#FFFFFF] transition-colors text-[10px] uppercase tracking-widest border-t border-[#333333] pt-6"
              >
                Existing User? <span className="text-[#b5172c]">Sign In</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 2. TRANSPARENT PROCESSING OVERLAY */}
      {stage === 'processing' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px]">
          {/* HUD Elements */}
          <div className="absolute inset-0 bg-linear-to-b from-[#b5172c]/5 via-transparent to-transparent pointer-events-none" />
          <div className="absolute inset-0 border border-[#b5172c]/10 pointer-events-none" />

          <div className="relative z-10 flex flex-col items-center justify-center w-full">
            <div className="mb-12 transform scale-110">
              <AegisLoader />
            </div>

            <div className="text-center space-y-6">
              <div className="space-y-3">
                <p className="text-[#b5172c] font-black text-sm tracking-[0.5em] uppercase animate-pulse">
                  Registration in Progress
                </p>
                <p className="text-white font-mono text-base font-bold tracking-[0.3em] uppercase">
                  Please Wait...
                </p>
              </div>

              <div className="space-y-2 pt-4 border-t border-[#b5172c]/20">
                <p className="text-[#cccccc] text-xs font-bold tracking-widest uppercase">
                  Creating Identity...
                </p>
                <p className="text-[#505050] text-[11px] font-bold tracking-widest mt-6 pt-4 border-t border-[#333333] uppercase">
                  DO NOT CLOSE OR REFRESH THIS WINDOW
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </LandingLayout>
  );
};

export default Register;