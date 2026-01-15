import React, { useState } from 'react';
import Navbar from './components/Landing/Navbar';
import Hero from './components/Landing/Hero';
import Features from './components/Landing/Features';
import Auth from './components/Pages/Auth';

function App() {
  const [view, setView] = useState('landing');

  if (view === 'login' || view === 'register') {
    return <Auth type={view} onBack={() => setView('landing')} onSwitch={setView} />;
  }

  return (
    /* Add bg-slate-950 here to ensure no white gaps appear */
    <div className="min-h-screen bg-slate-950 text-slate-200 selection:bg-blue-500/30">
      <Navbar onLogin={() => setView('login')} onRegister={() => setView('register')} />
      <main>
        <Hero onGetStarted={() => setView('register')} />
        <Features />
      </main>
      
      {/* Dark Footer */}
      <footer className="py-12 border-t border-white/5 bg-slate-950 text-center">
        <p className="text-slate-500 text-sm font-medium">
          &copy; 2026 Aegis Vault. All data is locally encrypted.
        </p>
      </footer>
    </div>
  );
}
export default App;