export default function Navbar({ onLogin, onRegister }) {
  return (
    <nav className="fixed top-0 w-full z-50 bg-slate-950/80 backdrop-blur-md border-b border-slate-800/50">
      <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20">
            <span className="text-white font-black text-xl">A</span>
          </div>
          <span className="text-2xl font-black tracking-tighter text-white uppercase">Aegis</span>
        </div>
        <div className="flex items-center gap-6">
          <button onClick={onLogin} className="font-bold text-slate-400 hover:text-white transition-colors cursor-pointer">
            Log in
          </button>
          <button onClick={onRegister} className="bg-blue-600 text-white px-6 py-2.5 rounded-full font-bold hover:bg-blue-500 transition-all active:scale-95 shadow-lg shadow-blue-600/20 cursor-pointer">
            Sign up
          </button>
        </div>
      </div>
    </nav>
  );
}