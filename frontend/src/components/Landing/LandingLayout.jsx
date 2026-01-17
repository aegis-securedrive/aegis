import React, { useState, useEffect, useRef } from 'react';

const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()_+";

export default function LandingLayout({ children }) {
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [noise, setNoise] = useState("");
  const containerRef = useRef(null);

  const generateNoise = () => {
    const amount = Math.floor((window.innerWidth * window.innerHeight) / 100);
    let result = "";
    for (let i = 0; i < amount; i++) {
      result += CHARS[Math.floor(Math.random() * CHARS.length)];
    }
    return result;
  };

  useEffect(() => {
    setNoise(generateNoise());
    const handleResize = () => setNoise(generateNoise());
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleMouseMove = (e) => {
    // We use e.clientX/Y so it tracks relative to the viewport
    setMousePos({ x: e.clientX, y: e.clientY });
    setNoise(generateNoise());
  };

  return (
    <div 
      ref={containerRef}
      onMouseMove={handleMouseMove}
      className="relative min-h-screen bg-[#020617] overflow-x-hidden"
    >
{/* GLOBAL BACKGROUND NOISE */}
<div className="fixed inset-0 pointer-events-none select-none z-0 overflow-hidden">
  <div className="absolute inset-0 opacity-25"> {/* Increased opacity for visibility */}
    <div className="w-full h-full break-all font-mono text-[25px] leading-[0.85] tracking-widest text-white/90 whitespace-normal text-center uppercase">
      {noise}
    </div>
  </div>
  
  {/* Mouse Glow - Increased radius and opacity */}
  <div 
    className="absolute inset-0 z-10"
    style={{
      background: `radial-gradient(800px circle at ${mousePos.x}px ${mousePos.y}px, rgba(37, 99, 235, 0.4), transparent 100%)`
    }}
  />
</div>

      {/* FOREGROUND CONTENT */}
      <div className="relative z-30">
        {children}
      </div>
    </div>
  );
}