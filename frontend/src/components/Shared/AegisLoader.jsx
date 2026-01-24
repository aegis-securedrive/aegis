import React from "react";
import { motion } from "framer-motion";

const AegisLoader = () => {
  const transitionConfig = {
    duration: 2.5,
    repeat: Infinity,
    ease: "easeInOut",
  };

  return (
    <div className="relative w-80 h-80 flex items-center justify-center">
      <div className="absolute w-72 h-72 bg-red-900/10 rounded-full blur-[110px] -z-10 animate-pulse" />

      {/* Layer 1: Border */}
      <motion.img
        src="/aegis-border.png"
        alt="Aegis Border"
        className="absolute w-full h-full object-contain contrast-125"
        // MATCH the initial scale of the block
        initial={{ scale: 0.95, opacity: 0.4 }}
        animate={{ 
          opacity: [0.4, 0.2, 0.4],
          scale: [0.95, 1, 0.95] 
        }}
        transition={transitionConfig}
      />

      {/* Layer 2: Block */}
      <motion.img
        src="/aegis-block.png"
        alt="Aegis Block"
        className="absolute w-full h-full object-contain"
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ 
          opacity: [0, 1, 0],
          scale: [0.95, 1, 0.95],
          filter: [
            "drop-shadow(0 0 10px rgba(181,23,44,0.3))",
            "drop-shadow(0 0 40px rgba(181,23,44,0.7))",
            "drop-shadow(0 0 10px rgba(181,23,44,0.3))"
          ]
        }}
        transition={transitionConfig}
      />
    </div>
  );
};

export default AegisLoader;