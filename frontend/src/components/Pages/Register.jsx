import React, { useState } from 'react';
import { API_BASE_URL,  getHeaders } from '../../utils/api';
import { initiateRegistration } from '../../utils/auth_crypto';

const Register = ({ onBack, onSwitchToLogin }) => {
  const [formData, setFormData] = useState({
    email: '',
    username: '',
    password: '',
    confirmPassword: ''
  });
  const [status, setStatus] = useState({ loading: false, error: '' });

  const handleRegister = async (e) => {
    e.preventDefault();
    if (formData.password !== formData.confirmPassword) {
      return setStatus({ ...status, error: "Passwords do not match" });
    }

    setStatus({ loading: true, error: '' });

    try {
      // 1. Run the heavy crypto pipeline
      const vaultData = await initiateRegistration(formData.email, formData.password);

      // 2. Prepare the payload for FastAPI
      const payload = {
        email: formData.email,
        username: formData.username,
        auth_hash: vaultData.authHash,
        rsa_public_key: vaultData.rsa_public_key,
        rsa_encrypted_private_key: JSON.stringify(vaultData.rsa_encrypted_private_key),
        rsa_encrypted_folder_key: JSON.stringify(vaultData.rsa_encrypted_folder_key)
      };

      // 3. Post to backend
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });

      if (!response.ok) throw new Error("Registration failed on server");

      alert("Vault successfully initialized. You can now login.");
      onSwitchToLogin();
      
    } catch (err) {
      setStatus({ loading: false, error: err.message });
    }
  };

  return (
    <div className="w-full max-w-md bg-slate-900/40 backdrop-blur-2xl p-10 rounded-[2.5rem] border border-white/5 shadow-2xl relative overflow-hidden">
      {/* Visual scanning line animation while loading */}
      {status.loading && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-sm">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4" />
          <p className="text-blue-400 font-black tracking-widest text-xs uppercase animate-pulse">
            Registering your identity. Please wait...
          </p>
        </div>
      )}

      <div className="relative z-10">
        <h2 className="text-4xl font-black text-white mb-2 tracking-tight uppercase">Initialize</h2>
        <p className="text-slate-400 mb-8 text-sm font-medium">Create your sovereign vault identity.</p>

        {status.error && (
          <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs font-bold uppercase tracking-wider">
            {status.error}
          </div>
        )}

        <form onSubmit={handleRegister} className="space-y-4">
          <div className="space-y-1">
            <label className="text-[10px] font-black text-blue-400 uppercase tracking-[0.2em] ml-2">Email</label>
            <input 
              type="email" required
              className="w-full bg-slate-950/50 border border-white/5 rounded-2xl px-6 py-4 text-white focus:border-blue-500/50 outline-none transition-all"
              onChange={(e) => setFormData({...formData, email: e.target.value})}
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-black text-blue-400 uppercase tracking-[0.2em] ml-2">Username</label>
            <input 
              type="text" required
              className="w-full bg-slate-950/50 border border-white/5 rounded-2xl px-6 py-4 text-white focus:border-blue-500/50 outline-none transition-all"
              onChange={(e) => setFormData({...formData, username: e.target.value})}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-black text-blue-400 uppercase tracking-[0.2em] ml-2">Password</label>
              <input 
                type="password" required
                className="w-full bg-slate-950/50 border border-white/5 rounded-2xl px-6 py-4 text-white focus:border-blue-500/50 outline-none transition-all text-xs"
                onChange={(e) => setFormData({...formData, password: e.target.value})}
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-blue-400 uppercase tracking-[0.2em] ml-2">Confirm</label>
              <input 
                type="password" required
                className="w-full bg-slate-950/50 border border-white/5 rounded-2xl px-6 py-4 text-white focus:border-blue-500/50 outline-none transition-all text-xs"
                onChange={(e) => setFormData({...formData, confirmPassword: e.target.value})}
              />
            </div>
          </div>

          <button 
            type="submit"
            className="w-full py-5 mt-4 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl font-black text-lg transition-all shadow-lg shadow-blue-600/20 active:scale-95 uppercase tracking-widest cursor-pointer"
          >
            Create Vault
          </button>
        </form>

        <button 
          onClick={onSwitchToLogin}
          className="w-full mt-8 text-slate-500 font-bold hover:text-blue-400 transition-colors text-xs uppercase tracking-widest cursor-pointer"
        >
          Existing Operator? Sign In
        </button>
      </div>
    </div>
  );
};

export default Register;