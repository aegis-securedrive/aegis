export default function Hero({ onGetStarted, onLogin}) {
  const scrollToFeatures = () => {
    document.getElementById('features-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section className="min-h-[90vh] flex flex-col justify-center items-center text-center px-8 pt-40 font-hero">
      <div className="max-w-7xl">
        {/* - cursor-none: Removes the cursor over the header.
          - group: Allows the hover state to trigger the bordered text effect.
        */}
        <h1 className="group flex flex-col items-center justify-center cursor-none select-none mb-12">
          
          {/* Top Line: "SILENT SECURITY." */}
          <span className="text-6xl md:text-[100px] leading-none uppercase italic text-[#E0E0E0] transition-all duration-300 
                           group-hover:[-webkit-text-stroke:2px_rgba(244,244,244,0.5)] group-hover:text-transparent ">
            Private Storage
          </span>
          
          {/* Bottom Line: "UNFAILING PROTECTION." */}
          <span className="text-5xl md:text-[80px] leading-none uppercase italic text-aegis-carmine transition-all duration-300 
                           group-hover:text-transparent group-hover:[-webkit-text-stroke:4px_rgba(181,23,44,0.5)]">
            Secure Sharing
          </span>
        </h1>

        {/* Dual Button Layout matching the image */}
        <div className="flex flex-col sm:flex-row gap-6 justify-center items-cente font-sans">
          <button 
            onClick={onGetStarted}
            className="w-full sm:w-auto bg-[#b5172c] hover:bg-[#8B1222] text-white text-xs font-black uppercase tracking-[0.4em] py-6 px-16 transition-all border-b-4 border-[#710f1c] active:translate-y-1 cursor-pointer"
          >
            Join Aegis
          </button>
          
          <button 
            onClick={onLogin}
            className="w-full sm:w-auto border border-[#757780]/50 hover:border-white text-white text-xs font-black uppercase tracking-[0.4em] py-6 px-16 transition-all cursor-pointer"
          >
            Log in
          </button>
        </div>
      </div>
      
      {/* Scroll Trigger matching the expand_more icon */}
<button 
  onClick={scrollToFeatures}
  className="mt-50 relative z-10 opacity-70 hover:opacity-100 transition-all cursor-pointer animate-aegis-bob group"
>
  {/* The Container Circle */}
  <div className="flex flex-col items-center justify-center w-14 h-20 border-4 border-white/20 rounded-full hover:border-[#b5172c]/50 transition-colors duration-500">
    
    {/* The Triple Chevrons */}
    <div className="aegis-chevron mb-[-4px]"></div>
    <div className="aegis-chevron mb-[-4px] opacity-50"></div>
    <div className="aegis-chevron opacity-20"></div>
    
  </div>
</button>
    </section>
  );
}