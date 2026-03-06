import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { getPublicFolderContents } from '../../utils/api';
import { unlockPublicFolderKey, downloadPublicFolderFile } from '../../utils/shareTransfer';
import { Loader2, Download, AlertCircle, Folder, FileText, ChevronLeft } from 'lucide-react';

const PublicFolderView = () => {
    const { folderId } = useParams();
    const navigate = useNavigate();
    const location = useLocation();

    const [status, setStatus] = useState('loading');
    const [error, setError] = useState('');
    const [contents, setContents] = useState({ folder: null, subfolders: [], files: [] });
    
    // We store the raw keys in memory. 
    // State is passed via React Router navigation so we don't lose the parent key when we click a subfolder!
    const [currentRawKey, setCurrentRawKey] = useState(null);
    const [downloadingId, setDownloadingId] = useState(null);

    useEffect(() => {
        loadFolder();
    }, [folderId]);

    const loadFolder = async () => {
        setStatus('loading');
        try {
            // 1. Fetch contents from the unauthenticated endpoint
            const data = await getPublicFolderContents(folderId);
            setContents(data);

            // 2. Figure out how to unlock this specific folder
            const hash = window.location.hash.substring(1); // Get #xyz from URL
            const passedParentKey = location.state?.parentRawKey; // Passed if clicking a subfolder
            
            // 3. Decrypt and store the raw key for THIS folder in memory
            const rawKey = await unlockPublicFolderKey(data.folder, hash, passedParentKey);
            setCurrentRawKey(rawKey);
            
            setStatus('idle');
        } catch (err) {
            setError(err.message || "Failed to load folder.");
            setStatus('error');
        }
    };

    const handleSubfolderClick = (subfolderId) => {
        // When navigating to a subfolder, we pass THIS folder's raw key in router state
        // so the next page can use it to decrypt the subfolder's keys!
        navigate(`/share/folder/${subfolderId}${window.location.hash}`, { 
            state: { parentRawKey: currentRawKey } 
        });
    };

    const handleDownload = async (fileObj) => {
        if (!currentRawKey || downloadingId) return;
        setDownloadingId(fileObj.id);
        try {
            await downloadPublicFolderFile(fileObj, currentRawKey);
        } catch (err) {
            alert(err.message || "Download failed.");
        } finally {
            setDownloadingId(null);
        }
    };

    const formatFileSize = (bytes) => {
        if (bytes === 0) return '0 B';
        const k = 1024, sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    if (status === 'loading') {
        return <div className="h-screen bg-[#0a0a0a] flex items-center justify-center text-[#b5172c]"><Loader2 className="w-8 h-8 animate-spin" /></div>;
    }

    if (status === 'error') {
        return (
            <div className="h-screen bg-[#0a0a0a] flex items-center justify-center p-6">
                <div className="max-w-md w-full border border-red-500/30 bg-red-500/10 p-8 text-center text-red-500 font-black tracking-widest text-[11px] uppercase flex flex-col items-center gap-4">
                    <AlertCircle className="w-8 h-8" /> {error}
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#0a0a0a] text-white font-['Outfit'] flex flex-col p-4 md:p-10">
            <div className="max-w-5xl w-full mx-auto border border-[#333] bg-[#1a1a1a] shadow-2xl flex flex-col flex-1">
                
                {/* HEADER */}
                <div className="p-6 border-b border-[#333] flex items-center gap-4 bg-[#111]">
                    {location.state?.parentRawKey && (
                        <button onClick={() => navigate(-1)} className="p-2 hover:bg-[#333] transition-colors"><ChevronLeft className="w-5 h-5 text-[#757780]" /></button>
                    )}
                    <Folder className="w-6 h-6 text-[#b5172c]" />
                    <h1 className="text-sm md:text-base font-black uppercase tracking-[0.2em]">{contents.folder.name}</h1>
                </div>

                {/* CONTENTS */}
                <div className="flex-1 p-4 md:p-6 overflow-y-auto">
                    {contents.subfolders.length === 0 && contents.files.length === 0 ? (
                        <p className="text-center text-[#505258] font-bold uppercase tracking-widest py-10 text-[10px]">Folder is empty</p>
                    ) : (
                        <div className="flex flex-col gap-2">
                            
                            {/* RENDER SUBFOLDERS */}
                            {contents.subfolders.map(sub => (
                                <div key={sub.id} onClick={() => handleSubfolderClick(sub.folder_id)} className="flex items-center gap-4 p-4 border border-[#333] bg-[#0a0a0a] hover:border-yellow-500/50 cursor-pointer transition-colors group">
                                    <Folder className="w-5 h-5 text-yellow-500 fill-yellow-500/20" />
                                    <span className="text-xs font-black uppercase tracking-wider flex-1 group-hover:text-yellow-500 transition-colors">{sub.name}</span>
                                </div>
                            ))}

                            {/* RENDER FILES */}
                            {contents.files.map(file => (
                                <div key={file.id} className="flex items-center gap-4 p-4 border border-[#333] bg-[#0a0a0a] hover:border-[#b5172c]/40 transition-colors">
                                    <FileText className="w-5 h-5 text-[#757780]" />
                                    <div className="flex flex-col flex-1 min-w-0">
                                        <span className="text-xs font-black uppercase tracking-wider truncate">{file.name}</span>
                                        <span className="text-[9px] text-[#505258] font-bold uppercase tracking-widest">{formatFileSize(file.size)}</span>
                                    </div>
                                    <button 
                                        onClick={() => handleDownload(file)}
                                        disabled={downloadingId === file.id}
                                        className="px-4 py-2 bg-white/5 hover:bg-[#b5172c]/20 text-[#757780] hover:text-white transition-all text-[10px] font-black uppercase tracking-widest flex items-center gap-2"
                                    >
                                        {downloadingId === file.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                                        <span className="hidden md:inline">Download</span>
                                    </button>
                                </div>
                            ))}

                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default PublicFolderView;