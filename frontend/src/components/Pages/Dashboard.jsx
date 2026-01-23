import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import AegisLoader from '../Shared/AegisLoader';

const Dashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [stage, setStage] = useState('idle');

  const handleLogout = async () => {
    // Prevent multiple clicks
    if (stage === 'processing') return;
    
    const startTime = Date.now();
    
    setStage('processing');
    
    try {
      // Wait for at least 4 seconds total
      setTimeout(async () => {
        try {
          await logout();
          setStage('idle');
          navigate('/');
        } catch (error) {
          console.error("Logout error:", error);
          setStage('idle');
        }
      }, 3900);
      
    } catch (error) {
      console.error("Logout error:", error);
      setStage('idle');
    }
  };

  return (
    <div className="flex h-screen bg-[#1e1e1e] text-[#FFFFFF] font-['Outfit'] overflow-hidden">
      
      {/* --- FULL-SCREEN TRANSITION LAYER (Only shows during processing) --- */}
      {stage === 'processing' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-[#0a0a0a]" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#b5172c]/10 via-transparent to-transparent" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-[#b5172c]/15 via-transparent to-transparent animate-pulse" />
          
          <div className="absolute inset-0 border-[1px] border-[#b5172c]/30 shadow-[0_0_80px_30px_rgba(181,23,44,0.15)]" />
          
          <div className="relative z-10 flex flex-col items-center justify-center w-full">
            {/* AegisLoader */}
            <div className="mb-12 transform scale-110">
              <AegisLoader />
            </div>
            
            <div className="text-center space-y-6">
              <div className="space-y-3">
                <p className="text-[#b5172c] font-black text-sm tracking-[0.5em] uppercase animate-pulse">
                  Terminating Session
                </p>
                <p className="text-white font-mono text-base font-bold tracking-[0.3em] uppercase">
                  RSA_4096_SESSION_CLOSE...
                </p>
              </div>
              
              <div className="space-y-2 pt-4 border-t border-[#b5172c]/20">
                <p className="text-[#cccccc] text-xs font-bold tracking-widest">
                  SECURING VAULT DATA...
                </p>
                
                <p className="text-[#505050] text-[11px] font-bold tracking-widest mt-6 pt-4 border-t border-[#333333]">
                  DO NOT CLOSE OR REFRESH THIS WINDOW
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <aside className={`w-64 border-r border-[#757780]/30 bg-[#1e1e1e] flex flex-col shrink-0 transition-all duration-500 ${stage !== 'idle' ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100'}`}>
        <div className="p-6 flex items-center gap-3 border-b border-[#757780]/30 h-20">
          <img src="../public/aegis-block.png" alt="AEGIS Logo" className="w-12 h-12 object-contain" />
          <span className="text-lg font-black tracking-[0.2em] text-white uppercase">Aegis</span>
        </div>

        <nav className="flex-1 px-4 space-y-2 mt-8">
          <div className="p-3 bg-[#b5172c]/10 text-[#b5172c] border-l-4 border-[#b5172c] font-black text-[11px] uppercase tracking-[0.25em] cursor-default mb-4">
            Filesystem
          </div>
          <button className="w-full flex items-center gap-4 px-4 py-4 text-xs font-black text-[#A0A0A0] hover:text-white hover:bg-white/5 transition-all uppercase tracking-widest">
            <span className="material-symbols-outlined font-black">folder</span>
            All Vaults
          </button>
          <button className="w-full flex items-center gap-4 px-4 py-4 text-xs font-black text-[#505258] uppercase tracking-widest cursor-not-allowed opacity-40">
            <span className="material-symbols-outlined font-black">share</span>
            Shared
          </button>
        </nav>
        <div className="p-3 border-t border-[#757780]/30 bg-[#1A1A1A]">
          <div className="p-4 border border-[#333333] rounded-[4px] hover:border-[#b5172c] hover:opacity-90">
            <p className="text-[9px] font-black text-[#b5172c] uppercase tracking-[0.3em] mb-1">Active Operator</p>
            <p className="text-xs font-black text-white truncate uppercase tracking-widest">
              {user?.username || 'ROOT_ADM'}
            </p>
            <button 
              onClick={handleLogout}
              disabled={stage === 'processing'}
              className="mt-4 w-full py-2 bg-[#710f1c]/10 hover:bg-[#b5172c] text-[#b5172c] hover:text-white border border-[#b5172c]/40 text-[9px] font-black transition-all uppercase tracking-widest cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {stage === 'processing' ? 'TERMINATING...' : 'Terminate Session'}
            </button>
          </div>
        </div>
      </aside>

      <main className={`flex-1 flex flex-col bg-[#1e1e1e] transition-all duration-500 ${stage !== 'idle' ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100'}`}>

        <header className="h-20 border-b border-[#757780]/30 flex items-center justify-between px-10 bg-[#1e1e1e] shrink-0">
          <h2 className="text-2xl font-black text-white uppercase tracking-[0.15em]">Root Vault</h2>
          <div className="flex items-center gap-6">
             <div className="flex items-center gap-2">
                <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                <span className="text-[10px] font-black text-[#A0A0A0] uppercase tracking-widest">RSA-4096 Secure</span>
             </div>
            <button className="px-8 py-3 bg-[#b5172c] hover:bg-[#8B1222] text-white border-b-4 border-[#710f1c] text-[11px] font-black uppercase tracking-[0.2em] transition-all active:translate-y-1">
              Upload Resource
            </button>
          </div>
        </header>

        <section className="p-10 flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            
            <div className="col-span-full p-6 bg-[#b5172c]/5 border border-[#b5172c]/30 relative overflow-hidden group max-w-2xl">
              <h3 className="text-xl font-black text-white mb-1 uppercase tracking-tighter ">Identity Active</h3>
              <p className="text-[#A0A0A0] text-[10px] font-black leading-tight uppercase tracking-[0.1em]">
                Your sovereign encryption layer is fully operational.<br /> All filesystem interactions are currently <span className="text-[#b15761]"> end-to-end encrypted.</span >
              </p>
            </div>

            <div className="p-6 bg-[#2B2B2B]/40 border border-[#333333] hover:border-[#b5172c] transition-all cursor-pointer group max-w-xs">
               <div className="w-10 h-10 border border-[#333333] text-[#757780] group-hover:text-[#b5172c] group-hover:border-[#b5172c] flex items-center justify-center mb-4 transition-colors">
                  <span className="material-symbols-outlined text-3xl font-black"></span>
               </div>
               <h4 className="text-sm font-black text-white uppercase tracking-[0.1em] mb-1">Vault_Archives</h4>
               <p className="text-[#757780] text-[9px] font-black uppercase tracking-widest opacity-80">Encrypted // 0 Resources</p>
            </div>
            
          </div>
        </section>
      </main>
    </div>
  );
};

export default Dashboard;