import { useNavigate } from 'react-router-dom';
import LandingLayout from '../Landing/LandingLayout';
import Navbar from '../Landing/Navbar';
import Hero from '../Landing/Hero';
import Features from '../Landing/Features';

const Landing = () => {
  const navigate = useNavigate();

  return (
    <LandingLayout>
      <Navbar 
        onLogin={() => navigate('/login')} 
        onRegister={() => navigate('/register')} 
      />
      <main>
        {/* Use navigate instead of window.location for smoother transitions */}
        <Hero onGetStarted={() => navigate('/register')} />
        <Features />
      </main>
      <footer className="py-12 border-t border-white/5 bg-slate-950/40 backdrop-blur-sm text-center">
        <p className="text-slate-500 text-sm font-medium">
          &copy; {new Date().getFullYear()} Aegis — Secure Zero-Knowledge Storage
        </p>
      </footer>
    </LandingLayout>
  );
};

export default Landing;