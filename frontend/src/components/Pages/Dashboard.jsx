import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import AegisLoader from '../Shared/AegisLoader';
import { getFoldersMe, getFolderFiles } from '../../utils/api';
import { uploadFile, downloadFile } from '../../utils/fileTransfer';

const Dashboard = () => {
  const { user, logout, masterKey } = useAuth();
  const navigate = useNavigate();
  const [stage, setStage] = useState('idle');
  const [folders, setFolders] = useState([]);
  const [files, setFiles] = useState([]);
  const [rootFolder, setRootFolder] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);
  const [transferError, setTransferError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await getFoldersMe();
        if (cancelled) return;
        setFolders(list);
        const root = list.find((f) => f.parent_id == null);
        if (root) {
          setRootFolder(root);
          const fileList = await getFolderFiles(root.folder_id);
          if (!cancelled) setFiles(fileList);
        }
      } catch (e) {
        if (!cancelled) setTransferError(e?.message || 'Failed to load folders');
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const refreshFiles = async () => {
    if (!rootFolder) return;
    try {
      const list = await getFolderFiles(rootFolder.folder_id);
      setFiles(list);
    } catch (e) {
      setTransferError(e?.message || 'Failed to refresh files');
    }
  };

  const handleUploadClick = () => {
    if (!masterKey || !rootFolder || uploading) return;
    setTransferError('');
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !masterKey || !rootFolder) return;
    e.target.value = '';
    setUploading(true);
    setTransferError('');
    try {
      await uploadFile(file, {
        folderId: rootFolder.folder_id,
        encryptedFolderKey: rootFolder.encrypted_folder_key,
      }, masterKey);
      await refreshFiles();
    } catch (err) {
      setTransferError(err?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (folderFileId) => {
    if (!masterKey || downloadingId) return;
    setDownloadingId(folderFileId);
    setTransferError('');
    try {
      console.log("Dowload started....")
      await downloadFile(folderFileId, masterKey);
    } catch (err) {
      console.error("Download error: ", err);
      setTransferError(err?.message || 'Download failed');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleLogout = async () => {
    if (stage === 'processing') return;
    
    const startTime = Date.now();
    
    setStage('processing');
    try {
      setTimeout(async () => {
        try {
          await logout();
          setStage('idle');
          navigate('/');
        } catch (error) {
          console.error("Logout error:", error);
          setStage('idle');
        }
      }, 3900);
    } catch (error) {
      console.error("Logout error:", error);
      setStage('idle');
    }
  };

  return (
    <div className="flex h-screen bg-[#0a0a0a] text-[#FFFFFF] font-['Outfit'] overflow-hidden">
      
      {/* 1. CONTENT BLUR ZONE: Using your custom blur class for the lockdown effect */}
      <div className={`flex w-full h-full transition-all duration-700 ${stage === 'processing' ? 'system-lockdown-blur' : ''}`}>
        
        <aside className="w-64 border-r border-[#757780]/30 bg-[#1e1e1e] flex flex-col shrink-0">
          <div className="p-6 flex items-center gap-3 border-b border-[#757780]/30 h-20">
            <img src="/aegis-block.png" alt="AEGIS Logo" className="w-12 h-12 object-contain" />
            <span className="text-lg font-black tracking-[0.2em] text-white uppercase">Aegis</span>
          </div>

          <nav className="flex-1 px-4 space-y-2 mt-8">
            <div className="p-3 bg-[#b5172c]/10 text-[#b5172c] border-l-4 border-[#b5172c] font-black text-[11px] uppercase tracking-[0.25em] cursor-default mb-4">
              Filesystem
            </div>
            <button className="w-full flex items-center gap-4 px-4 py-4 text-xs font-black text-[#A0A0A0] hover:text-white hover:bg-white/5 transition-all uppercase tracking-widest">
              <span className="material-symbols-outlined font-black text-base">folder</span>
              All Vaults
            </button>
            <button className="w-full flex items-center gap-4 px-4 py-4 text-xs font-black text-[#505258] uppercase tracking-widest cursor-not-allowed opacity-40">
              <span className="material-symbols-outlined font-black text-base">share</span>
              Shared
            </button>
          </nav>

          <div className="p-3 border-t border-[#757780]/30 bg-[#1A1A1A]">
            <div className="p-4 border border-[#333333] rounded-[4px] hover:border-[#b5172c] transition-all group">
              <p className="text-[9px] font-black text-[#b5172c] uppercase tracking-[0.3em] mb-1">Active Operator</p>
              <p className="text-xs font-black text-white truncate uppercase tracking-widest">
                {user?.username || 'ROOT_ADM'}
              </p>
              <button 
                onClick={handleLogout}
                disabled={stage === 'processing'}
                className="mt-4 w-full py-2 bg-[#710f1c]/10 hover:bg-[#b5172c] text-[#b5172c] hover:text-white border border-[#b5172c]/40 text-[9px] font-black transition-all uppercase tracking-widest cursor-pointer disabled:opacity-50"
              >
                {stage === 'processing' ? 'TERMINATING...' : 'Terminate Session'}
              </button>
            </div>
          </div>
        </aside>

        <main className="flex-1 flex flex-col bg-[#1e1e1e]">
          <header className="h-20 border-b border-[#757780]/30 flex items-center justify-between px-10 shrink-0">
            <h2 className="text-2xl font-black text-white uppercase tracking-[0.15em]">Root Vault</h2>
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                <span className="text-[10px] font-black text-[#A0A0A0] uppercase tracking-widest">RSA-4096 Secure</span>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={handleFileChange}
              />
              <button
                onClick={handleUploadClick}
                disabled={!masterKey || !rootFolder || uploading}
                className="px-8 py-3 bg-[#b5172c] hover:bg-[#8B1222] disabled:opacity-50 disabled:cursor-not-allowed text-white border-b-4 border-[#710f1c] text-[11px] font-black uppercase tracking-[0.2em] transition-all active:translate-y-1"
              >
                {uploading ? 'UPLOADING…' : 'Upload Resource'}
              </button>
            </div>
          </header>

          <section className="p-10 flex-1 overflow-y-auto">
            {transferError && (
              <div className="mb-6 p-4 bg-[#b5172c]/10 border border-[#b5172c]/30 text-[#b5172c] text-[10px] font-black uppercase tracking-widest">
                {transferError}
              </div>
            )}
            {!masterKey && (
              <div className="mb-6 p-4 bg-amber-500/10 border border-amber-500/30 text-amber-500 text-[10px] font-black uppercase tracking-widest">
                Re-login required for upload/download. Master key not in session.
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              <div className="col-span-full p-6 bg-[#b5172c]/5 border border-[#b5172c]/30 relative overflow-hidden group max-w-2xl">
                <h3 className="text-xl font-black text-white mb-1 uppercase tracking-tighter">Identity Active</h3>
                <p className="text-[#A0A0A0] text-[10px] font-black leading-tight uppercase tracking-[0.1em]">
                  Your sovereign encryption layer is fully operational.<br /> All filesystem interactions are currently <span className="text-[#b15761]">end-to-end encrypted.</span>
                </p>
              </div>

              {rootFolder && (
                <div className="p-6 bg-[#2B2B2B]/40 border border-[#333333] hover:border-[#b5172c] transition-all cursor-pointer group max-w-xs">
                  <div className="w-10 h-10 border border-[#333333] text-[#757780] group-hover:text-[#b5172c] group-hover:border-[#b5172c] flex items-center justify-center mb-4 transition-colors">
                    <span className="material-symbols-outlined text-3xl font-black">folder</span>
                  </div>
                  <h4 className="text-sm font-black text-white uppercase tracking-[0.1em] mb-1">{rootFolder.name || 'Root'}</h4>
                  <p className="text-[#757780] text-[9px] font-black uppercase tracking-widest opacity-80">Encrypted // {files.length} Resources</p>
                </div>
              )}

              {files.map((f) => (
                <div
                  key={f.folder_file_id || f.id}
                  className="p-6 bg-[#2B2B2B]/40 border border-[#333333] hover:border-[#b5172c] transition-all group max-w-xs flex flex-col"
                >
                  <div className="w-10 h-10 border border-[#333333] text-[#757780] group-hover:text-[#b5172c] group-hover:border-[#b5172c] flex items-center justify-center mb-4 transition-colors">
                    <span className="material-symbols-outlined text-3xl font-black">description</span>
                  </div>
                  <h4 className="text-sm font-black text-white uppercase tracking-[0.1em] mb-1 truncate">{f.file_name}</h4>
                  <p className="text-[#757780] text-[9px] font-black uppercase tracking-widest opacity-80 mb-4">Encrypted file</p>
                  <button
                    onClick={() => handleDownload(f.folder_file_id || f.id)}
                    disabled={!masterKey || downloadingId !== null}
                    className="mt-auto py-2 px-4 bg-[#b5172c]/10 hover:bg-[#b5172c] text-[#b5172c] hover:text-white border border-[#b5172c]/40 text-[9px] font-black uppercase tracking-widest transition-all disabled:opacity-50"
                  >
                    {downloadingId === (f.folder_file_id || f.id) ? 'DECRYPTING…' : 'Download'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </main>
      </div>

      {/* 2. TRANSPARENT PROCESSING OVERLAY: Now uses your glass logic */}
      {stage === 'processing' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px]">
          {/* HUD Brackets from App.css */}
          <div className="absolute inset-0 pointer-events-none">
            <div className="modal-accent ma-tl" />
            <div className="modal-accent ma-tr" />
            <div className="modal-accent ma-bl" />
            <div className="modal-accent ma-br" />
          </div>

          <div className="relative z-10 flex flex-col items-center justify-center w-full">
            <div className="mb-12 transform scale-110">
              <AegisLoader />
            </div>
            
            <div className="text-center space-y-6">
              <div className="space-y-3">
                <p className="text-[#b5172c] font-black text-sm tracking-[0.5em] uppercase animate-pulse">
                  Logging Out
                </p>
                <p className="text-white font-mono text-base font-bold tracking-[0.3em] uppercase">
                  Please Wait...
                </p>
              </div>
              
              <div className="space-y-2 pt-4 border-t border-[#b5172c]/20">
                <p className="text-[#cccccc] text-xs font-bold tracking-widest uppercase">
                  Closing Secure Session...
                </p>
                <p className="text-[#505050] text-[11px] font-bold tracking-widest mt-6 pt-4 border-t border-[#333333] uppercase">
                  Do not close or refresh this window
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;