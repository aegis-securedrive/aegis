import { useNavigate } from 'react-router-dom';

export default function Navbar({ onLogin, onRegister }) {
  const navigate = useNavigate();
  return (
    <nav className="fixed top-0 w-full z-50 bg-slate-950/40 backdrop-blur-xl border-b border-white/5">
      <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 bg-blue-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-500/20">
            <span className="text-white font-black text-lg">A</span>
          </div>
          <span className="text-xl font-bold tracking-tighter text-white uppercase">Aegis</span>
        </div>
        <div className="flex items-center gap-6">
          <button onClick={() => navigate('/login')} className="text-sm font-bold text-slate-400 hover:text-white transition-colors cursor-pointer">
            Log in
          </button>
          <button onClick={() => navigate('/register')} className="bg-blue-600 text-white px-5 py-2 rounded-full text-sm font-bold hover:bg-blue-500 transition-all shadow-lg shadow-blue-600/20 cursor-pointer">
            Sign up
          </button>
        </div>
      </div>
    </nav>
  );
}