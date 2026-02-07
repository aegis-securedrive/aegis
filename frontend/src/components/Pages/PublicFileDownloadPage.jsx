import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { processPublicDownload } from '../../utils/shareTransfer';
import { getPublicFileData } from '../../utils/api'; // Ensure this exists in api.js
import { Loader2, Download, AlertCircle, Lock, FileText } from 'lucide-react';
import AegisLoader from '../Shared/AegisLoader';

const PublicFileDownloadPage = () => {
  const { folderFileId } = useParams();
  const [searchParams] = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [fileMeta, setFileMeta] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | idle | processing | success | error
  const [error, setError] = useState('');

  // 1. Load file details and check access
  useEffect(() => {
    if (user && folderFileId) {
      loadFileData();
    }
  }, [user, folderFileId]);

  const loadFileData = async () => {
    try {
      const data = await getPublicFileData(folderFileId);
      setFileMeta(data);
      setStatus('idle');
    } catch (err) {
      setError("This link is no longer active or you don't have permission.");
      setStatus('error');
    }
  };

  // 2. Identity Check
  if (authLoading) return <AegisLoader />;
  if (!user) {
    return (
      <div className="h-screen bg-[#0a0a0a] flex items-center justify-center p-6">
        <div className="max-w-md w-full border border-[#b5172c]/30 bg-[#1a1a1a] p-10 text-center">
          <Lock className="w-12 h-12 text-[#b5172c] mx-auto mb-6" />
          <h2 className="text-white font-black uppercase tracking-widest mb-4 text-sm">Sign In Required</h2>
          <p className="text-[#757780] text-[11px] font-bold uppercase tracking-widest mb-8 leading-relaxed">
            You must be logged into Aegis to access this shared file.
          </p>
          <button 
            onClick={() => navigate('/login')}
            className="w-full py-4 bg-[#b5172c] text-white text-[11px] font-black uppercase tracking-widest hover:bg-[#8B1222] transition-all"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  const handleStartDownload = async () => {
    const k = searchParams.get('k');
    const xyz = window.location.hash.substring(1);

    if (!k || !xyz) {
      setError("The link is incomplete. Please check the URL.");
      setStatus('error');
      return;
    }

    setStatus('processing');
    try {
      await processPublicDownload(folderFileId, k, xyz);
      setStatus('success');
    } catch (err) {
      setError("Could not download file. The link might be broken.");
      setStatus('error');
    }
  };

  if (status === 'loading') return <AegisLoader />;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white font-['Outfit'] flex items-center justify-center p-6">
      <div className="max-w-md w-full border border-[#333] bg-[#1a1a1a] p-8 relative shadow-2xl">
        <div className="absolute top-0 left-0 w-full h-1 bg-[#b5172c]" />
        
        <div className="text-center">
          <div className="inline-flex p-4 bg-white/5 border border-white/10 rounded-full mb-6">
            <FileText className="w-10 h-10 text-white" />
          </div>

          <h1 className="text-sm font-black uppercase tracking-[0.2em] text-[#757780] mb-2">Shared File</h1>
          <h2 className="text-lg font-black uppercase tracking-wider text-white mb-10 break-all">
            {fileMeta?.file_name || "Unknown File"}
          </h2>

          {status === 'error' && (
            <div className="mb-8 p-4 bg-red-500/10 border border-red-500/30 text-red-500 text-[10px] font-black uppercase tracking-widest flex items-center gap-3 text-left leading-relaxed">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {status === 'success' && (
            <div className="mb-8 p-4 bg-green-500/10 border border-green-500/30 text-green-500 text-[10px] font-black uppercase tracking-widest">
              Success! Your download is starting.
            </div>
          )}

          <button
            onClick={handleStartDownload}
            disabled={status === 'processing' || status === 'error'}
            className="w-full py-5 bg-[#b5172c] hover:bg-[#8B1222] disabled:opacity-50 text-white border-b-4 border-[#710f1c] text-[11px] font-black uppercase tracking-[0.2em] transition-all active:translate-y-1 flex items-center justify-center gap-3"
          >
            {status === 'processing' ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Downloading...</>
            ) : (
              <><Download className="w-4 h-4" /> Download Now</>
            )}
          </button>

          <div className="mt-10 pt-6 border-t border-[#333] flex flex-col items-center gap-2 opacity-50">
            <span className="text-[9px] font-black text-[#757780] uppercase tracking-widest">
              Verified User: {user.username}
            </span>
            <span className="text-[8px] font-bold text-[#505258] uppercase tracking-[0.2em]">
              End-to-End Encrypted
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PublicFileDownloadPage;