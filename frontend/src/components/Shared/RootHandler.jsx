import { useAuth } from "../context/AuthContext";
import Landing from "../Pages/Landing";
import Dashboard from "../Pages/Dashboard";

export const RootHandler = () => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#020617] flex flex-col items-center justify-center relative overflow-hidden">
        {/* Visual Background Glow */}
        <div className="absolute w-[500px] h-[500px] bg-blue-600/10 rounded-full blur-[120px] animate-pulse" />
        
        <div className="relative z-10 flex flex-col items-center">
          {/* Main Spinner Ring */}
          <div className="relative w-20 h-20">
            {/* Outer Static Ring */}
            <div className="absolute inset-0 border-4 border-white/5 rounded-full" />
            
            {/* Inner Spinning Gradient Ring */}
            <div className="absolute inset-0 border-4 border-blue-600 border-t-transparent rounded-full animate-spin shadow-[0_0_20px_rgba(37,99,235,0.4)]" />
            
            {/* Center Pulsing Dot */}
            <div className="absolute inset-[35%] bg-blue-400 rounded-full animate-pulse shadow-[0_0_15px_rgba(96,165,250,0.8)]" />
          </div>

          {/* Decrypting Text Effect */}
          <div className="mt-8 flex flex-col items-center space-y-2">
            <p className="text-blue-400 font-black tracking-[0.3em] text-xs uppercase animate-pulse">
              Initializing Aegis
            </p>
            <p className="text-slate-500 font-mono text-[10px] uppercase tracking-widest opacity-50">
              Decrypting Identity Vault...
            </p>
          </div>
        </div>

        {/* Bottom Status bar for aesthetic */}
        <div className="absolute bottom-10 left-10 right-10 flex justify-between items-center opacity-20">
          <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-blue-500 to-transparent" />
          <span className="mx-4 font-mono text-[10px] text-blue-400 uppercase tracking-tighter">
            Secure Session Recovery
          </span>
          <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-blue-500 to-transparent" />
        </div>
      </div>
    );
  }

  return isAuthenticated ? <Dashboard /> : <Landing />;
};