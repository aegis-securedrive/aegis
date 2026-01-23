import { useNavigate } from 'react-router-dom';
import LandingLayout from '../Landing/LandingLayout';
import Navbar from '../Landing/Navbar';
import Hero from '../Landing/Hero';
import Features from '../Landing/Features';

const Landing = () => {
  const navigate = useNavigate();

  return (
    <LandingLayout>
      <Navbar />
      <main>
        <Hero 
          onGetStarted={() => navigate('/register')} 
          onLogin={() => navigate("/login")}  
        />
        <Features id="features-section" />
      </main>

      <footer className="border-t border-[#757780]/30 py-16 bg-[#1e1e1e]">
        <div className="max-w-7xl mx-auto px-8 flex flex-col md:flex-row justify-between items-center gap-8">
          <div className="text-[10px] font-black uppercase tracking-[0.3em] text-[#757780]">
            © {new Date().getFullYear()} AEGIS
          </div>
          <div className="flex gap-10">
            <button className="text-[10px] font-black uppercase tracking-[0.2em] text-[#757780] hover:text-white transition-colors">Documentation</button>
            <button className="text-[10px] font-black uppercase tracking-[0.2em] text-[#757780] hover:text-white transition-colors">Legal</button>
          </div>
        </div>
      </footer>
    </LandingLayout>
  );
};

export default Landing;