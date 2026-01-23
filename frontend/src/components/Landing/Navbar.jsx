import { useNavigate } from 'react-router-dom';

export default function Navbar() {
  const navigate = useNavigate();
  return (
    <nav className="fixed top-0 w-full z-50 bg-[#1e1e1e]/80 backdrop-blur-xl border-b border-[#757780]/30 font-sans">
      <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate('/')}>
          <img src="../public/aegis-block.png" alt="AEGIS Logo" className="w-10 h-10 object-contain" />
          <span className="text-xl font-black tracking-[0.2em] text-white uppercase">Aegis</span>
        </div>
        <div className="flex items-center gap-8">
          <button onClick={() => navigate('/login')} className="text-[11px] font-black text-[#A0A0A0] hover:text-white uppercase tracking-widest transition-colors">
            Access Vault
          </button>
          <button onClick={() => navigate('/register')} className="bg-[#b5172c] text-white px-6 py-3 text-[11px] font-black uppercase tracking-widest hover:bg-[#8B1222] transition-all border border-[#710f1c]">
            Get Started
          </button>
        </div>
      </div>
    </nav>
  );
}