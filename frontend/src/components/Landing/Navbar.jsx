import { useNavigate } from 'react-router-dom';

export default function Navbar() {
  const navigate = useNavigate();
  return (
    <nav className="fixed top-0 w-full z-50 bg-[#1e1e1e]/80 backdrop-blur-xl border-b border-[#757780]/30 font-sans">
      {/* 1. Reduced mobile container padding from px-6 to px-4 */}
      <div className="max-w-7xl mx-auto px-4 md:px-6 h-20 flex items-center justify-between">
        
        {/* 2. Added shrink-0 to prevent the logo from getting crushed */}
        <div className="flex items-center gap-2 md:gap-3 cursor-pointer shrink-0" onClick={() => navigate('/')}>
          {/* Scaled down logo slightly on mobile */}
          <img src="/aegis-block.png" alt="AEGIS Logo" className="w-8 h-8 md:w-10 md:h-10 object-contain" />
          {/* Scaled down text slightly on mobile */}
          <span className="text-lg md:text-xl font-black tracking-[0.2em] text-white uppercase">Aegis</span>
        </div>
        
        {/* 3. Reduced gap-8 to gap-4 on mobile */}
        <div className="flex items-center gap-4 md:gap-8 shrink-0">
          <button onClick={() => navigate('/login')} className="text-[10px] md:text-[11px] font-black text-[#A0A0A0] hover:text-white uppercase tracking-widest transition-colors whitespace-nowrap">
            Log in
          </button>
          {/* 4. Reduced button padding on mobile, added whitespace-nowrap to prevent text stacking */}
          <button onClick={() => navigate('/register')} className="bg-[#b5172c] text-white px-4 py-2 md:px-6 md:py-3 text-[10px] md:text-[11px] font-black uppercase tracking-widest hover:bg-[#8B1222] transition-all border border-[#710f1c] whitespace-nowrap">
            Get Started
          </button>
        </div>
        
      </div>
    </nav>
  );
}