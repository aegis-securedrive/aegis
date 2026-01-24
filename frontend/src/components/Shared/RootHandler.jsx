import { useAuth } from "../context/AuthContext";
import Landing from "../Pages/Landing";
import Dashboard from "../Pages/Dashboard";
import AegisLoader from "./AegisLoader";
import { motion, AnimatePresence } from "framer-motion";

export const RootHandler = () => {
  const { isAuthenticated, loading, processing } = useAuth();

  // We use AnimatePresence to handle the exit animation of the loader
  return (
    <AnimatePresence mode="wait">
      {loading || processing ? (
        <motion.div
          key="loader-screen"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.05 }} // Slight scale up on exit for "zoom into dashboard" feel
          transition={{ duration: 0.5 }}
          className="min-h-screen bg-[#020617] flex flex-col items-center justify-center relative overflow-hidden"
        >
          {/* Ambient background glow */}
          <div className="absolute w-[600px] h-[600px] bg-red-900/10 rounded-full blur-[120px] animate-pulse pointer-events-none" />
          
          <div className="relative z-10 flex flex-col items-center">
            <AegisLoader />

            <div className="mt-12 flex flex-col items-center space-y-3 text-center">
              <motion.p 
                key={processing ? "auth-text" : "init-text"} // Key switch triggers a smooth re-animation
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-red-500 font-black tracking-[0.4em] text-xs uppercase"
              >
                {processing ? "Authorizing Identity" : "Initializing Aegis"}
              </motion.p>
              
              <p className="text-slate-500 font-mono text-[10px] uppercase tracking-[0.2em] opacity-60">
                {processing 
                  ? "Synchronizing Secure Key Exchange..." 
                  : "Decrypting Identity Vault..."}
              </p>
            </div>
          </div>

          {/* Bottom Branding Bar */}
          <div className="absolute bottom-10 left-10 right-10 flex justify-between items-center opacity-30">
            <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-red-800 to-transparent" />
            <span className="mx-6 font-mono text-[9px] text-red-500 uppercase tracking-widest">
              Aegis Secure Protocol v2.0
            </span>
            <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-red-800 to-transparent" />
          </div>
        </motion.div>
      ) : (
        <motion.div
          key="main-content"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5 }}
          className="min-h-screen w-full"
        >
          {isAuthenticated ? <Dashboard /> : <Landing />}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default RootHandler;