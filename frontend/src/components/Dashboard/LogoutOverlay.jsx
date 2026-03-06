import AegisLoader from '../Shared/AegisLoader'; // Adjust path if needed

const LogoutOverlay = ({ stage }) => {
  if (stage !== 'processing') return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px]">
      <div className="relative z-10 flex flex-col items-center justify-center w-full">
        <div className="mb-12 transform scale-110"><AegisLoader /></div>
        <div className="text-center space-y-6">
          <div className="space-y-3">
            <p className="text-[#b5172c] font-black text-sm tracking-[0.5em] uppercase animate-pulse">Logging Out</p>
            <p className="text-white font-mono text-base font-bold tracking-[0.3em] uppercase">Please Wait...</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LogoutOverlay;   