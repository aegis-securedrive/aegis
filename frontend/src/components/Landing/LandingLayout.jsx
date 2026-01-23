import React, { useState, useEffect } from 'react';

const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()_+";

export default function LandingLayout({ children }) {
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [noise, setNoise] = useState("");

  const generateNoise = () => {
    const amount = Math.floor((window.innerWidth * window.innerHeight) / 100);
    return Array.from({ length: amount }, () => CHARS[Math.floor(Math.random() * CHARS.length)]).join("");
  };

  useEffect(() => {
    setNoise(generateNoise());
    const handleResize = () => setNoise(generateNoise());
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div 
      onMouseMove={(e) => {
        setMousePos({ x: e.clientX, y: e.clientY });
        setNoise(generateNoise());
      }}
      className="relative min-h-screen bg-[#1e1e1e] font-['Manrope'] selection:bg-[#b5172c] selection:text-white overflow-x-hidden"
    >
      {/* Background Matrix/Noise Layer */}
      <div className="fixed inset-0 pointer-events-none z-0 opacity-[0.07] overflow-hidden">
        <div className="w-full h-full break-all font-mono text-[20px] leading-tight text-white whitespace-normal uppercase">
          {noise}
        </div>
      </div>
      
      {/* Mouse Interaction Glow */}
      <div 
        className="fixed inset-0 z-10 pointer-events-none transition-opacity duration-300"
        style={{
          background: `radial-gradient(300px circle at ${mousePos.x}px ${mousePos.y}px, rgba(231, 49, 74, 0.25), transparent 150%)`
        }}
      />

      <div className="relative z-30">{children}</div>
    </div>
  );
}