import { useNavigate } from 'react-router-dom';
import { Shield, Share } from 'lucide-react';

const Sidebar = ({ currentVault, user, stage, onLogout }) => {
  const navigate = useNavigate();

  return (
    <aside className="w-64 border-r border-[#757780]/30 bg-[#1e1e1e] flex flex-col shrink-0">
      <div className="p-6 flex items-center gap-3 border-b border-[#757780]/30 h-20">
        <img src="/aegis-block.png" alt="AEGIS Logo" className="w-12 h-12 object-contain" />
        <span className="text-lg font-black tracking-[0.2em] text-white uppercase">Aegis</span>
      </div>

      <nav className="flex-1 px-4 space-y-2 mt-8">
        <div className="p-3 bg-[#b5172c]/10 text-[#b5172c] border-l-4 border-[#b5172c] font-black text-[11px] uppercase tracking-[0.25em] mb-4">
          Filesystem
        </div>
        <button
          onClick={() => navigate('/dashboard/root')}
          className={`w-full flex items-center gap-4 px-4 py-4 text-xs font-black transition-all uppercase tracking-widest ${currentVault === 'root' ? 'text-white bg-white/5' : 'text-[#A0A0A0] hover:text-white'}`}
        >
          <Shield className="w-4 h-4" />
          Root Vault
        </button>
        <button
          onClick={() => navigate('/dashboard/shared')}
          className={`w-full flex items-center gap-4 px-4 py-4 text-xs font-black transition-all uppercase tracking-widest ${currentVault === 'shared' ? 'text-white bg-white/5' : 'text-[#A0A0A0] hover:text-white'}`}
        >
          <Share className="w-4 h-4" />
          Shared Vault
        </button>
      </nav>

      <div className="p-3 border-t border-[#757780]/30 bg-[#1A1A1A]">
        <div className="p-4 border border-[#333333] rounded-sm hover:border-[#b5172c] transition-all group">
          <p className="text-[9px] font-black text-[#b5172c] uppercase tracking-[0.3em] mb-1">Active Operator</p>
          <p className="text-xs font-black text-white truncate uppercase tracking-widest">
            {user?.username || 'ROOT_ADM'}
          </p>
          <button
            onClick={onLogout}
            disabled={stage === 'processing'}
            className="mt-4 w-full py-2 bg-[#710f1c]/10 hover:bg-[#b5172c] text-[#b5172c] hover:text-white border border-[#b5172c]/40 text-[9px] font-black transition-all uppercase tracking-widest cursor-pointer disabled:opacity-50"
          >
            {stage === 'processing' ? 'TERMINATING...' : 'Terminate Session'}
          </button>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;