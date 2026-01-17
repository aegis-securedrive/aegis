export default function Hero({ onGetStarted }) {
  return (
    <section className="relative min-h-[80vh] w-full flex items-center justify-center bg-transparent overflow-hidden cursor-default">
      <div className="relative z-30 text-center px-6">
        <div className="backdrop-blur-[1px] py-8 rounded-full">
          <h1 
            className="text-[100px] md:text-[200px] font-black tracking-tighter transition-all duration-500 cursor-none select-none leading-none
                       text-white drop-shadow-[0_0_60px_rgba(37,99,235,0.6)]
                       hover:text-transparent hover:drop-shadow-[0_0_30px_rgba(37,99,235,0.8)]"
            style={{ WebkitTextStroke: '0px transparent' }}
            onMouseEnter={(e) => e.target.style.WebkitTextStroke = '2px #2563eb'}
            onMouseLeave={(e) => e.target.style.WebkitTextStroke = '0px transparent'}
          >
            AEGIS
          </h1>

          <p className="text-blue-400 text-sm md:text-base font-black tracking-[0.7em] uppercase mt-4 mb-10 drop-shadow-md">
            Hyper Protected Storage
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
    </section>
  );
}