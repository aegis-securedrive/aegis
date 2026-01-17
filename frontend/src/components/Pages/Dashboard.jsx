import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const Dashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="flex h-screen bg-[#020617] text-slate-200 font-sans overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 border-r border-white/5 bg-slate-950/50 flex flex-col">
        <div className="p-6 flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-500/20">
            <span className="text-white font-black text-sm">A</span>
          </div>
          <span className="text-lg font-bold tracking-tighter text-white uppercase">Aegis</span>
        </div>

        <nav className="flex-1 px-4 space-y-2 mt-4">
          <div className="p-3 bg-blue-600/10 text-blue-400 rounded-xl font-bold text-xs uppercase tracking-widest cursor-default">
            Filesystem
          </div>
          <button className="w-full flex items-center gap-3 px-4 py-3 text-sm font-semibold text-slate-400 hover:text-white hover:bg-white/5 rounded-xl transition-all">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
            All Files
          </button>
          <button className="w-full flex items-center gap-3 px-4 py-3 text-sm font-semibold text-slate-400 hover:text-white hover:bg-white/5 rounded-xl transition-all opacity-50 cursor-not-allowed">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
            Shared
          </button>
        </nav>

        <div className="p-4 border-t border-white/5">
          <div className="p-4 bg-white/5 rounded-2xl">
            <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-1">Operator</p>
            <p className="text-sm font-bold text-white truncate">{user?.username || 'Guest'}</p>
            <button 
              onClick={handleLogout}
              className="mt-4 w-full py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-lg text-xs font-bold transition-all uppercase tracking-tighter"
            >
              Terminate Session
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col">
        {/* Header */}
        <header className="h-20 border-b border-white/5 flex items-center justify-between px-8 bg-slate-950/20 backdrop-blur-md">
          <h2 className="text-xl font-black text-white uppercase tracking-tight">Root Vault</h2>
          <div className="flex items-center gap-4">
            <button className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all">
              Upload File
            </button>
          </div>
        </header>

        {/* Placeholder Content */}
        <section className="p-8 flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Status Card */}
            <div className="col-span-full p-8 bg-gradient-to-br from-blue-600/20 to-transparent border border-blue-500/20 rounded-[2rem]">
              <h3 className="text-2xl font-black text-white mb-2 uppercase italic">Vault Online</h3>
              <p className="text-slate-400 max-w-md text-sm leading-relaxed">
                Your RSA-4096 identity is active. All interactions with the filesystem are currently end-to-end encrypted using your master key.
              </p>
            </div>

            {/* Mock Folder */}
            <div className="p-6 bg-white/[0.03] border border-white/5 rounded-3xl hover:border-blue-500/30 transition-all cursor-pointer group">
               <div className="w-12 h-12 bg-blue-600/10 text-blue-400 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                  </svg>
               </div>
               <h4 className="text-white font-bold uppercase tracking-tight">Documents</h4>
               <p className="text-slate-500 text-xs mt-1">Encrypted • 0 Items</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

export default Dashboard;