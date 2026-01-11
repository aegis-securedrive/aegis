export default function Auth({ type, onBack, onSwitch }) {
  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6">
      <button onClick={onBack} className="mb-8 text-slate-500 hover:text-white transition-colors font-bold cursor-pointer">
        ← Exit to Landing
      </button>

      <div className="w-full max-w-md bg-slate-900 p-12 rounded-[2.5rem] border border-slate-800 shadow-2xl">
        <h2 className="text-3xl font-black text-white mb-2 capitalize">{type}</h2>
        <p className="text-slate-400 mb-8">Access the most secure storage on earth.</p>
        
        {/* Placeholder for form inputs */}
        <div className="space-y-4">
            <div className="w-full h-14 bg-slate-950 rounded-xl border border-slate-800" />
            <button className="w-full py-4 bg-blue-600 text-white rounded-xl font-bold">Continue</button>
        </div>

        <button onClick={() => onSwitch(type === 'login' ? 'register' : 'login')} className="mt-8 text-blue-400 font-bold hover:text-blue-300">
          {type === 'login' ? 'New here? Join Aegis' : 'Already a member? Sign in'}
        </button>
      </div>
    </div>
  );
}