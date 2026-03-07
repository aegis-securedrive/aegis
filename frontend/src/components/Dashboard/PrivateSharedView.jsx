import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { getFolderContents, authFetch } from '../../utils/api'; 
import { useAuth } from '../context/AuthContext';
import { unlockPrivateSharedFolder, unlockPublicFolderKey } from '../../utils/shareTransfer';
import { decryptKeyWithFolderKey, decryptFile } from '../../utils/file_crypto';
import { Loader2, Download, AlertCircle, Folder, FileText, ChevronLeft } from 'lucide-react';

// --- HELPER: Read directly from IndexedDB ---
const getFromAegisDB = (key) => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("AegisDB");
    request.onerror = () => reject("Failed to open AegisDB");
    request.onsuccess = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains("session")) {
        db.close();
        return resolve(null);
      }
      const transaction = db.transaction(["session"], "readonly");
      const store = transaction.objectStore("session");
      const getReq = store.get(key);
      getReq.onsuccess = () => {
        resolve(getReq.result);
        db.close();
      };
      getReq.onerror = () => {
        reject("Failed to read key from session store");
        db.close();
      };
    };
  });
};

const PrivateSharedView = () => {
    const { folderId } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const { user, masterKey } = useAuth();

    const [status, setStatus] = useState('loading');
    const [contents, setContents] = useState({ folders: [], files: [] });
    const [currentRawKey, setCurrentRawKey] = useState(null);
    const [downloadingId, setDownloadingId] = useState(null);

    // --- GRAB THE FOLDER NAME FROM ROUTER STATE ---
    const currentFolderName = location.state?.folderObj?.name || location.state?.shareObj?.name || "Shared Workspace";

    useEffect(() => {
        if (user && masterKey) loadFolder();
    }, [folderId, user, masterKey]);

    const loadFolder = async () => {
        setStatus('loading');
        try {
            // 1. Fetch the encrypted tree
            const data = await getFolderContents(folderId);
            setContents(data);

            // 2. Cryptographic Unlock
            const passedParentKey = location.state?.parentRawKey; 
            
            let rawKey;
            if (passedParentKey) {
                // We are deep in a subfolder, use the bridge key from State!
                const currentFolderData = location.state.folderObj;
                
                if (!currentFolderData) throw new Error("Missing folder context in router state");
                
                rawKey = await unlockPublicFolderKey(currentFolderData, null, passedParentKey);
            } else {
                // We are at the Root! 
                const shareObj = location.state?.shareObj;
                if (!shareObj) throw new Error("Missing share object");

                // --- ROBUST RSA KEY FETCHING ---
                let rawRsaKey = await getFromAegisDB('rsa_encrypted_private_key');
                if (!rawRsaKey && user?.rsa_encrypted_private_key) {
                    rawRsaKey = user.rsa_encrypted_private_key;
                }
                // Fallback just in case it's nested under keys (from login route)
                if (!rawRsaKey && user?.keys?.rsa_encrypted_private_key) {
                    rawRsaKey = user.keys.rsa_encrypted_private_key;
                }

                if (!rawRsaKey) {
                    throw new Error("RSA Private Key is missing from local storage. Please re-authenticate.");
                }

                // Decrypt using the securely fetched RSA Private Key
                rawKey = await unlockPrivateSharedFolder(shareObj, masterKey, rawRsaKey);
            }
            
            setCurrentRawKey(rawKey);
            setStatus('idle');
        } catch (err) {
            console.error("Access Error:", err);
            setStatus('error');
        }
    };

    const handleSubfolderClick = (subfolderObj) => {
        navigate(`/dashboard/shared-folder/${subfolderObj.folder_id}`, { 
            state: { parentRawKey: currentRawKey, folderObj: subfolderObj } 
        });
    };

    // --- SMART BACK BUTTON LOGIC ---
    const handleBackClick = () => {
        if (location.state?.parentRawKey) {
            navigate(-1); // Go back one folder level
        } else {
            navigate('/dashboard/shared'); // Go back to the main shared vault
        }
    };

    const handleDownload = async (fileObj) => {
        if (!currentRawKey || downloadingId) return;
        setDownloadingId(fileObj.id);
        
        try {
            // 1. Get the S3 URL and the file key
            const res = await authFetch(`${import.meta.env.VITE_API_URL || 'http://localhost:8000/api'}/files/download/${fileObj.id}`);
            if (!res.ok) throw new Error("Failed to get secure download link");
            const data = await res.json();

            // 2. Unwrap the File Key (F) using the decrypted Folder Key (currentRawKey)
            const F = await decryptKeyWithFolderKey(data.encrypted_file_key, currentRawKey);

            // 3. Fetch the encrypted Blob from S3
            const s3Res = await fetch(data.download_url);
            if (!s3Res.ok) throw new Error("Storage access failed.");
            const encryptedBlob = await s3Res.blob();

            // 4. Decrypt the file locally
            const decryptedBlob = await decryptFile(encryptedBlob, F);

            // 5. Trigger Browser Download
            const url = URL.createObjectURL(decryptedBlob);
            const a = document.createElement("a");
            a.href = url;
            a.download = data.file_name;
            document.body.appendChild(a);
            a.click();
            
            setTimeout(() => {
                URL.revokeObjectURL(url);
                document.body.removeChild(a);
            }, 100);

        } catch (err) {
            alert(err.message || "Download failed.");
        } finally {
            setDownloadingId(null);
        }
    };

    if (status === 'loading') return <div className="h-screen bg-[#0a0a0a] flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-[#b5172c]" /></div>;
    if (status === 'error') return <div className="h-screen bg-[#0a0a0a] text-red-500 flex justify-center items-center"><AlertCircle className="mr-2"/> Access Denied</div>;

    return (
        <div className="min-h-screen bg-[#0a0a0a] text-white p-10 font-['Outfit']">
            <div className="max-w-5xl mx-auto bg-[#1a1a1a] border border-[#333]">
                <div className="p-6 border-b border-[#333] flex items-center gap-4">
                    {/* ALWAYS SHOW THE BACK BUTTON */}
                    <button onClick={handleBackClick} className="mr-2 group" title="Go Back">
                        <ChevronLeft className="w-5 h-5 text-[#757780] group-hover:text-white transition-colors" />
                    </button>
                    
                    <Folder className="w-6 h-6 text-yellow-500" />
                    {/* DYNAMIC FOLDER NAME APPLIED HERE */}
                    <h1 className="text-base font-black tracking-[0.2em] truncate">{currentFolderName}</h1>
                </div>

                <div className="p-6 space-y-2">
                    {contents.folders.map(sub => (
                        <div key={sub.id} onClick={() => handleSubfolderClick(sub)} className="flex items-center gap-4 p-4 border border-[#333] cursor-pointer hover:border-yellow-500/50 transition-all">
                            <Folder className="w-5 h-5 text-yellow-500" />
                            <span className="text-xs font-black tracking-wider">{sub.name}</span>
                        </div>
                    ))}

                    {contents.files.map(file => (
                        <div key={file.id} className="flex items-center gap-4 p-4 border border-[#333] hover:border-[#b5172c]/40 transition-all">
                            <FileText className="w-5 h-5 text-[#757780]" />
                            <span className="text-xs font-black tracking-wider flex-1">{file.name}</span>
                            <button onClick={() => handleDownload(file)} className="px-4 py-2 bg-white/5 hover:bg-[#b5172c] text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all">
                                {downloadingId === file.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />} Download
                            </button>
                        </div>
                    ))}
                    {contents.folders.length === 0 && contents.files.length === 0 && (
                        <div className="text-center p-10 text-[#757780] text-[10px] font-black uppercase tracking-widest">
                            Folder is empty
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default PrivateSharedView;