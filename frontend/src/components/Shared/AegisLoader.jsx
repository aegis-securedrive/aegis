import React from "react";
import { motion } from "framer-motion";

const AegisLoader = () => {
  // We use a shared duration so the laser and the reveal are perfectly synced
  const transitionConfig = {
    duration: 4,
    repeat: Infinity,
    ease: "easeInOut",
    repeatDelay: 1
  };

  return (
    <div className="relative w-80 h-80 flex items-center justify-center">
      
      <img 
        src="/aegis-border.png" 
        alt="Scanning Base" 
        className="absolute w-full h-full object-contain opacity-30 grayscale contrast-125"
      />

      <motion.div
        className="absolute inset-0 z-10"
        initial={{ clipPath: "inset(0% 0% 100% 0%)" }} 
        animate={{ clipPath: "inset(0% 0% 0% 0%)" }}  
        transition={transitionConfig}
      >
        <img 
          src="/aegis-block.png" 
          alt="Clean Aegis Logo" 
          className="w-full h-full object-contain drop-shadow-[0_0_25px_rgba(181,23,44,0.5)]"
        />
      </motion.div>

      <motion.div
        className="absolute left-0 right-0 h-[2px] bg-red-500 z-20 shadow-[0_0_20px_#b5172c,0_0_40px_#ff0000]"
        initial={{ top: "0%" }}
        animate={{ top: "100%" }}
        transition={transitionConfig}
      />

      <div className="absolute w-72 h-72 bg-red-900/10 rounded-full blur-[110px] -z-10 animate-pulse" />
    </div>
  );
};

export default AegisLoader;