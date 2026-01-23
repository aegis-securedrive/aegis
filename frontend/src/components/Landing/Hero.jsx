import React from 'react';

export default function Hero({ onGetStarted }) {
  const scrollToFeatures = () => {
    document.getElementById('features-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section className="min-h-[90vh] flex flex-col justify-center items-center text-center px-8 pt-20 font-['Outfit']">
      <div className="max-w-7xl">
        {/* - cursor-none: Removes the cursor over the header.
          - group: Allows the hover state to trigger the bordered text effect.
        */}
        <h1 className="group flex flex-col items-center justify-center cursor-none select-none mb-12">
          
          {/* Top Line: "SILENT SECURITY." */}
          <span className="text-6xl md:text-[100px] font-black leading-none uppercase italic text-white transition-all duration-300 
                           group-hover:text-transparent group-hover:[-webkit-text-stroke:2px_white]">
            Silent Security.
          </span>
          
          {/* Bottom Line: "UNFAILING PROTECTION." */}
          <span className="text-5xl md:text-[80px] font-black leading-none uppercase italic text-white/30 transition-all duration-300 
                           group-hover:text-transparent group-hover:[-webkit-text-stroke:1px_rgba(255,255,255,0.5)]">
            Unfailing Protection.
          </span>
        </h1>
        
        <p className="text-[#A0A0A0] text-sm md:text-base font-black tracking-[0.6em] uppercase mb-16">
          Hyper Protected Storage // RSA-4096 Architecture
        </p>

        {/* Dual Button Layout matching the image */}
        <div className="flex flex-col sm:flex-row gap-6 justify-center items-center">
          <button 
            onClick={onGetStarted}
            className="w-full sm:w-auto bg-[#b5172c] hover:bg-[#8B1222] text-white text-xs font-black uppercase tracking-[0.4em] py-6 px-16 transition-all border-b-4 border-[#710f1c] active:translate-y-1 cursor-pointer"
          >
            Initiate Protocol
          </button>
          
          <button 
            onClick={scrollToFeatures}
            className="w-full sm:w-auto border border-[#757780]/50 hover:border-white text-white text-xs font-black uppercase tracking-[0.4em] py-6 px-16 transition-all cursor-pointer"
          >
            View Specs
          </button>
        </div>
      </div>
      
      {/* Scroll Trigger matching the expand_more icon */}
      <button 
        onClick={scrollToFeatures}
        className="mt-20 opacity-25 hover:opacity-80 transition-opacity animate-bounce cursor-pointer"
      >
        <span className="material-symbols-outlined text-4xl text-white border-3 border-white rounded-full w-13 h-16 flex items-center justify-center">↓</span>
      </button>
    </section>
  );
}