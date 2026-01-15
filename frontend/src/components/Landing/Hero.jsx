import React, { useState, useEffect, useRef } from 'react';

const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()_+";

export default function Hero({ onGetStarted }) {
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [noise, setNoise] = useState("");
  const containerRef = useRef(null);

  const generateNoise = () => {
    const amount = Math.floor((window.innerWidth * window.innerHeight) / 400);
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
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      setNoise(generateNoise());
    }
  };

  return (
    <section 
      ref={containerRef}
      onMouseMove={handleMouseMove}
      className="relative min-h-screen w-full flex items-center justify-center bg-[#020617] overflow-hidden cursor-default group/hero"
    >
      {/* BACKGROUND DATA STREAM */}
      <div className="absolute inset-0 opacity-25 pointer-events-none select-none overflow-hidden">
        <div className="w-full h-full break-all font-mono text-[30px] leading-[0.85] tracking-widest text-white/60 whitespace-normal text-center uppercase">
          {noise}
        </div>
      </div>

      {/* MOUSE GLOW */}
      <div 
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background: `radial-gradient(650px circle at ${mousePos.x}px ${mousePos.y}px, rgba(59, 130, 246, 0.35), transparent 100%)`
        }}
      />

      {/* CENTER CONTENT */}
      <div className="relative z-30 text-center px-6">
        <div className="backdrop-blur-[1px] py-8 rounded-full">
          {/* AEGIS LOGO WITH HOVER EFFECT */}
          <h1 
            className="text-[100px] md:text-[200px] font-black tracking-tighter transition-all duration-500 cursor-none select-none leading-none
                       text-white drop-shadow-[0_0_60px_rgba(37,99,235,0.6)]
                       hover:text-transparent hover:drop-shadow-[0_0_30px_rgba(37,99,235,0.8)]"
            style={{
               WebkitTextStroke: '0px transparent',
            }}
            onMouseEnter={(e) => e.target.style.WebkitTextStroke = '2px #2563eb'}
            onMouseLeave={(e) => e.target.style.WebkitTextStroke = '0px transparent'}
          >
            AEGIS
          </h1>

          <p className="text-blue-400 text-sm md:text-base font-black tracking-[0.7em] uppercase mt-4 mb-10 drop-shadow-md">
            Sovereign Storage Protocol
          </p>

          <button 
            onClick={onGetStarted}
            className="group relative px-16 py-5 bg-blue-600 text-white rounded-2xl font-black text-xl overflow-hidden transition-all hover:bg-blue-500 hover:scale-105 active:scale-95 shadow-[0_0_40px_rgba(37,99,235,0.5)] cursor-pointer"
          >
            <span className="relative z-10 uppercase tracking-widest">Enter Vault</span>
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
          </button>
        </div>
      </div>

      {/* Edge Vignette */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_center,transparent_0%,#020617_100%)]" />
    </section>
  );
}