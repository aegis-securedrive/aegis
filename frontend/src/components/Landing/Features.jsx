const FeatureCard = ({ num, title, description, icon }) => (
  <div className="p-10 bg-[#282828] border border-[#757780]/30 hover:border-[#b5172c] transition-all group relative overflow-hidden">
    <span className="absolute top-4 right-6 text-[#757780]/20 text-5xl font-black">{num}</span>
    <div className="w-14 h-14 border border-[#b5172c]/30 flex items-center justify-center mb-8 group-hover:bg-[#b5172c]/10 transition-colors">
      <span className="material-symbols-outlined text-[#b5172c] text-3xl">{icon}</span>
    </div>
    <h3 className="text-xl font-black text-white mb-4 uppercase tracking-wider">{title}</h3>
    <p className="text-[#A0A0A0] text-sm leading-relaxed font-bold uppercase tracking-wide">{description}</p>
  </div>
);

export default function Features({ id }) {
  return (
    <section id={id} className="py-32 px-6 bg-[#1e1e1e] border-t border-[#757780]/30 font-sans">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <FeatureCard num="01" icon="shield_lock" title="Local Encryption" description="Files are encrypted locally using AES-256 before ever leaving your hardware." />
          <FeatureCard num="02" icon="key" title="Zero Knowledge" description="We never store passwords or master keys. You are the only one with access." />
          <FeatureCard num="03" icon="hub" title="Secure Sharing" description="Share encrypted files through RSA-4096 identity verification protocols." />
        </div>
      </div>
    </section>
  );
}