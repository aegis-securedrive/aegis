import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import AegisLoader from '../Shared/AegisLoader';
import { getFoldersMe, getFolderContents, moveFile, renameFile, deleteFile, createFolder, renameFolder, moveFolder, deleteFolder, getSharingOverview } from '../../utils/api';
import { uploadFile, downloadFile } from '../../utils/fileTransfer';
import { useParams, Link } from 'react-router-dom';
import { FileText, Download, Share2, MoreVertical, Edit2, FolderInput, FolderPlus, Info, Trash2, Loader2, Shield, Share, Folder, Copy, X, ExternalLink, ShieldCheck } from 'lucide-react';
import { decryptKeyWithFolderKey, encryptKeyWithFolderKey } from '../../utils/file_crypto';
import { decryptFolderKey, generateAndEncryptFolderKey } from '../../utils/folder_crypto';
import { shareFilePublicly } from '../../utils/shareTransfer';
import { makeFilePrivate } from '../../utils/api';

const Dashboard = () => {
  const { user, logout, masterKey } = useAuth();
  const navigate = useNavigate();
  const [stage, setStage] = useState('idle');
  const [files, setFiles] = useState([]);
  const [rootFolder, setRootFolder] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);
  const [transferError, setTransferError] = useState('');
  const fileInputRef = useRef(null);
  const { vaultType } = useParams();
  const currentVault = vaultType || 'root';
  const [activeMenu, setActiveMenu] = useState(null);
  const [folderList, setFolderList] = useState([]);
  const [shareModel, setShareModel] = useState({ open: false, link: '', fileName: '' });
  const [activeShareMenu, setActiveShareMenu] = useState(null);
  const [sharedData, setSharedData] = useState({ public_assets: [], received_assets: [], sent_assets: [] });

  // Caching mechanism
  const folderListCache = useRef({ data: [], timestamp: 0 });
  const folderContentCache = useRef({}); // { [folderId]: { data: [], timestamp: 0 } }
  const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

  // Helper to format bytes to human-readable string
  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleMove = async (fileObj, targetFolderId, targetFolderEncryptedKey) => {
    if (!masterKey) return;

    try {
      const sourceFolderKey = await decryptFolderKey(rootFolder.encrypted_folder_key, masterKey);

      const rawFileKey = await decryptKeyWithFolderKey(fileObj.encrypted_folder_key, sourceFolderKey);

      const targetFolderKey = await decryptKeyWithFolderKey(targetFolderEncryptedKey, masterKey);

      const newEncryptedKeyObj = await encryptKeyWithFolderKey(rawFileKey, targetFolderKey);

      const newEncryptedKey = JSON.stringify(newEncryptedKeyObj);
      // 3. Call Move API
      await moveFile(fileObj.folder_file_id || fileObj.id, targetFolderId, JSON.stringify(newEncryptedKey));

      // 4. Optimistic Update
      const updatedFiles = files.filter(f => (f.folder_file_id || f.id) !== (fileObj.folder_file_id || fileObj.id));
      setFiles(updatedFiles);

      // 5. Update Cache
      const targetId = currentVault === 'root' ? rootFolder?.folder_id : currentVault;
      if (targetId) {
        folderContentCache.current[targetId] = { data: updatedFiles, timestamp: Date.now() };
      }

      // Invalidate Target Folder Cache
      if (folderContentCache.current[targetFolderId]) {
        delete folderContentCache.current[targetFolderId];
      }

      alert("File moved successfully!");
    } catch (err) {
      console.log("Error in moving file: ", err);
      setTransferError(err?.message || 'Failed to move file');
    }
  }

  const handleDelete = async (fileId) => {
    if (!confirm("Confirm to Delete this file")) return;

    try {
      // 1. Optimistic Update State
      const updatedFiles = files.filter(f => (f.folder_file_id || f.id) !== fileId);
      setFiles(updatedFiles);

      // 2. Update Cache
      const targetId = currentVault === 'root' ? rootFolder?.folder_id : currentVault;
      if (targetId) {
        folderContentCache.current[targetId] = { data: updatedFiles, timestamp: Date.now() };
      }

      await deleteFile(fileId);
      // await refreshFiles();
    } catch (err) {
      console.log("Error in deleting file: ", err);
      setTransferError(err?.message || 'Deletion Failed');
      await refreshFiles();
    }
  }

  const handleRename = async (fileId, currentName) => {
    const newName = prompt("Enter new name", currentName);
    if (!newName) return;

    try {
      // 1. Optimistic Update State
      const updatedFiles = files.map(f => (f.folder_file_id || f.id) === fileId ? { ...f, name: newName } : f);
      setFiles(updatedFiles);

      // 2. Update Cache
      const targetId = currentVault === 'root' ? rootFolder?.folder_id : currentVault;
      if (targetId) {
        folderContentCache.current[targetId] = { data: updatedFiles, timestamp: Date.now() };
      }

      await renameFile(fileId, newName);
      // await refreshFiles();
    } catch (err) {
      console.log("Error in renaming file: ", err);
      setTransferError(err?.message || 'Rename Failed');
      await refreshFiles();
    }
  }



  // Store all folders for lookup

  const handleCreateFolder = async () => {
    if (!masterKey || !rootFolder) return;
    const name = prompt("Enter Folder Name:");
    if (!name) return;

    try {
      let parentFolderId = rootFolder.folder_id;
      const targetId = currentVault === 'root' ? rootFolder?.folder_id : currentVault;

      if (currentVault !== 'root' && currentVault !== 'shared') {

        const currentFolderObj = folderList.find(f => f.folder_id === currentVault);
        if (currentFolderObj) {
          parentFolderId = currentFolderObj.folder_id;
        } else {
          setTransferError("Could not verify parent folder identity.");
          return;
        }
      }

      const keyData = generateAndEncryptFolderKey(masterKey);

      const newFolder = await createFolder({
        name: name,
        parent_folder_id: parentFolderId,
        encrypted_folder_key: JSON.stringify(keyData)
      });

      // Invalidate current folder content cache
      if (targetId && folderContentCache.current[targetId]) {
        delete folderContentCache.current[targetId];
      }

      // Update Sidebar Cache & State Optimistically without refetch
      const updatedList = [...folderList, newFolder];
      setFolderList(updatedList);
      folderListCache.current = { data: updatedList, timestamp: Date.now() };

      await refreshFiles();
    } catch (err) {
      setTransferError(err?.message || 'Failed to create folder');
    }
  };


  const handleFolderAction = async (action, folderObj) => {
    try {
      const folderId = folderObj.folder_id;
      const targetId = currentVault === 'root' ? rootFolder?.folder_id : currentVault;

      if (action == 'rename') {
        const newName = prompt("Enter new name", folderObj.name);
        if (newName) {
          // 1. Optimistic Update State
          const updatedFiles = files.map(f => f.folder_id === folderId ? { ...f, name: newName } : f);
          setFiles(updatedFiles);

          // 2. Build Updated Cache for Current View
          if (targetId) {
            folderContentCache.current[targetId] = { data: updatedFiles, timestamp: Date.now() };
          }

          // 3. Update Sidebar Cache & State Optimistically
          const updatedList = folderList.map(f => f.folder_id === folderId ? { ...f, name: newName } : f);
          setFolderList(updatedList);
          folderListCache.current = { data: updatedList, timestamp: Date.now() };

          await renameFolder(folderId, newName);
        }
      }
      else if (action == 'delete') {
        if (confirm("Delete this folder and all contents?")) {
          // 1. Optimistic Update State
          const updatedFiles = files.filter(f => f.folder_id !== folderId);
          setFiles(updatedFiles);

          // 2. Build Updated Cache for Current View
          if (targetId) {
            folderContentCache.current[targetId] = { data: updatedFiles, timestamp: Date.now() };
          }

          // 3. Update Sidebar Cache & State Optimistically
          const updatedList = folderList.filter(f => f.folder_id !== folderId);
          setFolderList(updatedList);
          folderListCache.current = { data: updatedList, timestamp: Date.now() };

          await deleteFolder(folderId);
        }
      }
      else if (action == 'move') {
        const targetParentId = prompt("Enter Target Folder ID:");
        if (targetParentId) {
          // 1. Optimistic Update State (Remove from view)
          const updatedFiles = files.filter(f => f.folder_id !== folderId);
          setFiles(updatedFiles);

          // 2. Build Updated Cache for Current View
          if (targetId) {
            folderContentCache.current[targetId] = { data: updatedFiles, timestamp: Date.now() };
          }

          // 3. Invalidate Target Folder Cache (so it fetches next time opened)
          if (folderContentCache.current[targetParentId]) {
            delete folderContentCache.current[targetParentId];
          }

          // 4. Update Sidebar Cache & State Optimistically
          const updatedList = folderList.map(f => f.folder_id === folderId ? { ...f, parent_id: targetParentId } : f);
          setFolderList(updatedList);
          folderListCache.current = { data: updatedList, timestamp: Date.now() };

          await moveFolder(folderId, targetParentId);
        }
      }
    } catch (err) {
      console.error("Folder action error:", err);
      setTransferError(err?.message || 'Folder action failed');
      // If error, force refresh to ensure consistent state
      await refreshFiles();
    }
  }

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        // 1. Sidebar Folder List with Cache
        const now = Date.now();
        let list = [];
        if (folderListCache.current.data.length > 0 && (now - folderListCache.current.timestamp < CACHE_DURATION)) {
          list = folderListCache.current.data;
        } else {
          try {
            list = await getFoldersMe();
            if (!cancelled) {
              folderListCache.current = { data: list, timestamp: now };
            }
          } catch (err) {
            console.error("Failed to fetch folder list", err);
          }
        }

        if (cancelled) return;
        setFolderList(list);

        const root = list.find((f) => f.parent_id == null);
        if (root) setRootFolder(root);

        // 2. Handle 'Shared' vault vs 'Standard' vault
        if (currentVault === 'shared') {
          setFiles([]); // Clear existing file rows immediately

          try {
            const data = await getSharingOverview();
            if (!cancelled) {
              setSharedData(data);
            }
          } catch (err) {
            if (!cancelled) setTransferError(err.message);
          }
        }
        else {
          // Normal vault logic
          try {
            // Determine if we use root ID or currentVault UUID
            const targetId = currentVault === 'root' ? root?.folder_id : currentVault;

            if (targetId) {
              // Check Cache for Content
              let merged = [];
              const cachedContent = folderContentCache.current[targetId];

              if (cachedContent && (now - cachedContent.timestamp < CACHE_DURATION)) {
                merged = cachedContent.data;
              } else {
                const contents = await getFolderContents(targetId);
                merged = [...contents.folders, ...contents.files].filter(f => f.folder_id !== targetId);
                folderContentCache.current[targetId] = { data: merged, timestamp: now };
              }

              if (!cancelled) {
                setFiles(merged);
              }
            }
          } catch (err) {
            console.error(err);
            if (!cancelled) setTransferError(err?.message || 'Failed to load files');
          }
        }
      } catch (e) {
        if (!cancelled) setTransferError('System synchronization failed.');
      }
    })();

    return () => { cancelled = true; };
  }, [currentVault, rootFolder?.folder_id]);



  const refreshFiles = async () => {
    if (currentVault === 'shared') {
      try {
        const data = await getSharingOverview();
        setSharedData(data);
      } catch (e) {
        setTransferError('Failed to refresh');
      }
      return;
    }

    try {
      let targetId = null;

      if (currentVault === 'root') {
        if (!rootFolder) return;
        targetId = rootFolder.folder_id;
      } else {
        targetId = currentVault;
      }
      if (targetId) {
        const contents = await getFolderContents(targetId);
        const merged = [...contents.folders, ...contents.files].filter(f => f.folder_id !== targetId);
        setFiles(merged);

        // Update content cache
        folderContentCache.current[targetId] = { data: merged, timestamp: Date.now() };
      }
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

    let targetId = rootFolder.folder_id;
    let targetKey = rootFolder.encrypted_folder_key;

    if (currentVault !== 'root' && currentVault !== 'shared') {
      const folderObj = folderList.find(f => f.folder_id === currentVault);
      if (folderObj) {
        targetId = folderObj.folder_id;
        targetKey = folderObj.encrypted_folder_key;
      }
      else {
        setTransferError('Invalid folder');
        return;
      }
    }
    else if (currentVault === 'shared') {
      setTransferError('Cannot upload in shared folder');
      return;
    }

    setUploading(true);
    setTransferError('');
    try {
      await uploadFile(file, {
        folderId: targetId,
        encryptedFolderKey: targetKey,
      }, masterKey);

      // Invalidate cache for this folder so new file appears
      if (folderContentCache.current[targetId]) {
        delete folderContentCache.current[targetId];
      }

      await refreshFiles();
    } catch (err) {
      setTransferError(err?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (folderFileId) => {
    if (!masterKey || downloadingId) return;
    const fileObj = files.find(f => (f.folder_file_id || f.id) === folderFileId);
    if (!fileObj) return;

    setDownloadingId(folderFileId);
    setTransferError('');
    try {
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

  const handleMakePublic = async (fileObj) => {
    setActiveMenu(null);
    setActiveShareMenu(null);

    try {
      let targetFolder = rootFolder;
      if (currentVault !== 'root') {
        targetFolder = folderList.find(f => f.folder_id === currentVault);
      }

      const link = await shareFilePublicly(fileObj, targetFolder, masterKey);
      setShareModel({ open: true, link, fileName: fileObj.name });
      await refreshFiles();
    } catch (err) {
      setTransferError(err.message || "Sharing failed");
    }
  };

  const handleRevokePublic = async (fileId) => {
    try {
      await makeFilePrivate(fileId);
      await refreshFiles();
    } catch (err) {
      setTransferError(err.message || "Revocation failed");
    }
  };

  return (
    <div className="flex h-screen bg-[#0a0a0a] text-[#FFFFFF] font-['Outfit'] overflow-hidden">
      {/* 1. CONTENT BLUR ZONE */}
      <div className={`flex w-full h-full transition-all duration-700 ${stage === 'processing' ? 'system-lockdown-blur' : ''}`}>

        {/* SIDEBAR */}
        <aside className="w-64 border-r border-[#757780]/30 bg-[#1e1e1e] flex flex-col shrink-0">
          <div className="p-6 flex items-center gap-3 border-b border-[#757780]/30 h-20">
            <img src="/aegis-block.png" alt="AEGIS Logo" className="w-12 h-12 object-contain" />
            <span className="text-lg font-black tracking-[0.2em] text-white uppercase">Aegis</span>
          </div>

          <nav className="flex-1 px-4 space-y-2 mt-8">
            <div className="p-3 bg-[#b5172c]/10 text-[#b5172c] border-l-4 border-[#b5172c] font-black text-[11px] uppercase tracking-[0.25em] mb-4">
              Filesystem
            </div>
            <button
              onClick={() => navigate('/dashboard/root')}
              className={`w-full flex items-center gap-4 px-4 py-4 text-xs font-black transition-all uppercase tracking-widest ${currentVault === 'root' ? 'text-white bg-white/5' : 'text-[#A0A0A0] hover:text-white'}`}
            >
              <Shield className="w-4 h-4" />
              Root Vault
            </button>
            <button
              onClick={() => navigate('/dashboard/shared')}
              className={`w-full flex items-center gap-4 px-4 py-4 text-xs font-black transition-all uppercase tracking-widest ${currentVault === 'shared' ? 'text-white bg-white/5' : 'text-[#A0A0A0] hover:text-white'}`}
            >
              <Share className="w-4 h-4" />
              Shared Vault
            </button>
          </nav>

          <div className="p-3 border-t border-[#757780]/30 bg-[#1A1A1A]">
            <div className="p-4 border border-[#333333] rounded-sm hover:border-[#b5172c] transition-all group">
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

        {/* MAIN CONTENT */}
        <main className="flex-1 flex flex-col bg-[#1e1e1e]">
          <header className="h-20 border-b border-[#757780]/30 flex items-center justify-between px-10 shrink-0">
            <div className="flex items-center gap-2">
              <nav className="flex items-center text-sm font-black uppercase tracking-widest text-[#757780]">
                <button
                  onClick={() => navigate('/dashboard/root')}
                  className={`hover:text-white transition-colors ${currentVault === 'root' ? 'text-white' : ''}`}
                >
                  Root
                </button>
                {currentVault !== 'root' && currentVault !== 'shared' && (() => {
                  const crumbs = [];
                  let curr = folderList.find(f => f.folder_id === currentVault);
                  while (curr && curr.parent_id) {
                    crumbs.unshift(curr);
                    curr = folderList.find(f => f.folder_id === curr.parent_id);
                  }
                  return crumbs.map(folder => (
                    <React.Fragment key={folder.folder_id}>
                      <span className="mx-2 text-[#333333]">/</span>
                      <button
                        onClick={() => navigate(`/dashboard/${folder.folder_id}`)}
                        className={`hover:text-white transition-colors ${folder.folder_id === currentVault ? 'text-white' : ''}`}
                      >
                        {folder.name}
                      </button>
                    </React.Fragment>
                  ));
                })()}
              </nav>
            </div>

            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                <span className="text-[10px] font-black text-[#A0A0A0] uppercase tracking-widest">RSA-4096 Secure</span>
              </div>

              <button
                onClick={handleCreateFolder}
                className="group p-3 border border-[#333333] rounded-sm hover:border-[#b5172c] transition-all"
              >
                <FolderPlus className="w-5 h-5 text-[#757780] group-hover:text-[#b5172c]" />
              </button>

              <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileChange} />

              <button
                onClick={handleUploadClick}
                disabled={!masterKey || !rootFolder || uploading}
                className="px-8 py-3 bg-[#b5172c] hover:bg-[#8B1222] disabled:opacity-50 text-white border-b-4 border-[#710f1c] text-[11px] font-black uppercase tracking-[0.2em] transition-all active:translate-y-1"
              >
                {uploading ? 'UPLOADING…' : 'Upload Resource'}
              </button>
            </div>
          </header>

          <section className="p-10 pt-7 flex-1 overflow-y-auto">
            {transferError && (
              <div className="mb-6 p-4 bg-[#b5172c]/10 border border-[#b5172c]/30 text-[#b5172c] text-[10px] font-black uppercase tracking-widest flex justify-between items-center">
                <span>{transferError}</span>
                <X className="w-4 h-4 cursor-pointer" onClick={() => setTransferError('')} />
              </div>
            )}

            {currentVault === 'shared' ? (
              <div className="space-y-12">
                {/* RECEIVED SECTION */}
                <div className="space-y-4">
                  <div className="flex items-center gap-3 border-b border-[#333333] pb-2">
                    <Download className="w-4 h-4 text-green-500" />
                    <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-[#757780]">Received Resources</h2>
                    <span className="text-[10px] bg-[#333333] px-2 py-0.5 rounded text-white font-mono">{sharedData.received_assets.length}</span>
                  </div>
                  {sharedData.received_assets.length === 0 ? (
                    <p className="text-[10px] text-[#505258] font-bold uppercase tracking-widest py-4 italic">No incoming secure transfers detected</p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {sharedData.received_assets.map(item => (
                        <div key={item.id} className="grid grid-cols-12 items-center px-6 py-4 bg-[#1A1A1A]/60 border border-[#333333] hover:border-[#b5172c]/40 transition-all group">
                          <div className="col-span-6 flex items-center gap-4">
                            {item.type === 'folder' ? <Folder className="text-yellow-500 w-4 h-4" /> : <FileText className="text-[#757780] w-4 h-4" />}
                            <div className="flex flex-col">
                              <span className="text-xs font-black text-white uppercase tracking-wider">{item.name}</span>
                              <span className="text-[9px] text-[#b5172c] font-black uppercase tracking-widest">Operator: {item.owner_username}</span>
                            </div>
                          </div>
                          <div className="col-span-3 text-[10px] font-bold text-[#505258] uppercase tracking-widest">{new Date(item.created_at).toLocaleDateString()}</div>
                          <div className="col-span-3 flex justify-end">
                            <button onClick={() => navigate(`/dashboard/${item.id}`)} className="px-4 py-1.5 border border-[#333333] hover:border-[#b5172c] text-[9px] font-black uppercase tracking-widest transition-all">Open</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* PUBLIC SECTION */}
                <div className="space-y-4">
                  <div className="flex items-center gap-3 border-b border-[#333333] pb-2">
                    <ExternalLink className="w-4 h-4 text-blue-400" />
                    <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-[#757780]">Public Distribution</h2>
                    <span className="text-[10px] bg-[#333333] px-2 py-0.5 rounded text-white font-mono">{sharedData.public_assets.length}</span>
                  </div>
                  {sharedData.public_assets.length === 0 ? (
                    <p className="text-[10px] text-[#505258] font-bold uppercase tracking-widest py-4 italic">No active public links</p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {sharedData.public_assets.map(item => (
                        <div key={item.id} className="grid grid-cols-12 items-center px-6 py-4 bg-[#1A1A1A]/60 border border-[#333333] hover:border-[#b5172c]/40 transition-all group">
                          <div className="col-span-6 flex items-center gap-4">
                            {item.type === 'folder' ? <Folder className="text-yellow-500 w-4 h-4" /> : <FileText className="text-blue-400 w-4 h-4" />}
                            <span className="text-xs font-black text-white uppercase tracking-wider">{item.name}</span>
                          </div>
                          <div className="col-span-3 text-[10px] font-bold text-[#505258] uppercase tracking-widest">{new Date(item.created_at).toLocaleDateString()}</div>
                          <div className="col-span-3 flex justify-end">
                            <button onClick={() => handleRevokePublic(item.id)} className="px-4 py-1.5 border border-[#333333] hover:border-red-500 text-red-500 text-[9px] font-black uppercase tracking-widest transition-all">Revoke</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* SENT SECTION */}
                <div className="space-y-4">
                  <div className="flex items-center gap-3 border-b border-[#333333] pb-2">
                    <Share2 className="w-4 h-4 text-[#b5172c]" />
                    <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-[#757780]">Outgoing Authorizations</h2>
                    <span className="text-[10px] bg-[#333333] px-2 py-0.5 rounded text-white font-mono">{sharedData.sent_assets.length}</span>
                  </div>
                  {sharedData.sent_assets.length === 0 ? (
                    <p className="text-[10px] text-[#505258] font-bold uppercase tracking-widest py-4 italic">No active outgoing authorizations</p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {sharedData.sent_assets.map(item => (
                        <div key={item.id} className="grid grid-cols-12 items-center px-6 py-4 bg-[#1A1A1A]/60 border border-[#333333] hover:border-[#b5172c]/40 transition-all group">
                          <div className="col-span-6 flex items-center gap-4">
                            {item.type === 'folder' ? <Folder className="text-yellow-500 w-4 h-4" /> : <FileText className="text-[#757780] w-4 h-4" />}
                            <div className="flex flex-col">
                              <span className="text-xs font-black text-white uppercase tracking-wider">{item.name}</span>
                              <span className="text-[9px] text-green-500 font-black uppercase tracking-widest">Recipient: {item.owner_username}</span>
                            </div>
                          </div>
                          <div className="col-span-3 text-[10px] font-bold text-[#505258] uppercase tracking-widest">{new Date(item.created_at).toLocaleDateString()}</div>
                          <div className="col-span-3 flex justify-end">
                            <button className="px-4 py-1.5 border border-[#333333] hover:border-[#b5172c] text-[9px] font-black uppercase tracking-widest transition-all">Manage</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              files.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 border border-[#333333] border-dashed">
                  <p className="text-[#505258] font-black uppercase tracking-[0.3em] text-[10px]">
                    {currentVault === 'root' ? 'ROOT VAULT IS EMPTY' : 'FOLDER IS EMPTY'}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <div className="grid grid-cols-12 px-6 py-3 text-[11px] font-black text-[#505258] uppercase tracking-[0.3em] border-b border-[#333333]">
                    <div className="col-span-7">File Name</div>
                    <div className="col-span-2 text-center">Size</div>
                    <div className="col-span-1 text-center">Timestamp</div>
                    <div className="col-span-2 text-right pr-4">Actions</div>
                  </div>

                  {files.map((f) => (
                    <div key={f.id} className="grid grid-cols-12 items-center px-6 py-5 bg-[#1A1A1A]/40 border border-[#333333] hover:border-[#b5172c]/40 transition-all group relative"
                      onDoubleClick={() => {
                        if (f.type === 'folder') {
                          navigate(`/dashboard/${f.folder_id}`);
                        } else {
                          handleDownload(f.folder_file_id || f.id);
                        }
                      }}
                    >
                      <div className="col-span-7 flex items-center gap-4">
                        {f.type === 'folder' ? (
                          <Folder className="text-yellow-500 w-5 h-5 fill-yellow-500/20" />
                        ) : (
                          <FileText className={`w-5 h-5 transition-colors ${f.public ? 'text-blue-400' : 'text-[#757780] group-hover:text-[#b5172c]'}`} />
                        )}

                        <div className="flex flex-col cursor-pointer" onClick={() => f.type === 'folder' && navigate(`/dashboard/${f.folder_id}`)}>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-black text-white uppercase tracking-wider truncate">{f.name}</span>
                            {f.public && (
                              <span className="px-2 py-0.5 bg-blue-500/10 border border-blue-500/30 text-blue-400 text-[8px] font-bold tracking-tighter uppercase">Public</span>
                            )}
                          </div>
                          <span className="text-[9px] text-[#505258] font-bold uppercase tracking-widest">
                            UID: {f.id.slice(0, 8)}...
                          </span>
                        </div>
                      </div>

                      <div className="col-span-2 flex justify-center text-[11px] font-bold text-[#757780] uppercase tracking-widest">
                        {f.size ? formatFileSize(f.size) : '—'}
                      </div>

                      <div className="col-span-1 flex flex-col items-center text-center">
                        <span className="text-[11px] font-black text-[#757780] uppercase tracking-widest">{new Date(f.created_at).toLocaleDateString()}</span>
                        <span className="text-[11px] font-bold text-[#505258] uppercase tracking-[0.2em]">
                          {new Date(f.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>

                      <div className="col-span-2 flex justify-end items-center gap-4 relative">
                        <button
                          onClick={() => handleDownload(f.folder_file_id || f.id)}
                          disabled={!masterKey || downloadingId !== null}
                          className="text-[#757780] hover:text-[#b5172c] transition-colors disabled:opacity-50"
                        >
                          {downloadingId === (f.folder_file_id || f.id) ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
                        </button>

                        <div className="relative">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveShareMenu(activeShareMenu === f.id ? null : f.id);
                            }}
                            className={`transition-colors ${f.public ? 'text-blue-400' : 'text-[#757780] hover:text-[#b5172c]'}`}
                          >
                            <Share2 className="w-5 h-5" />
                          </button>

                          {activeShareMenu === f.id && (
                            <>
                              <div className="fixed inset-0 z-40" onClick={() => setActiveShareMenu(null)} />
                              <div className="absolute right-0 mt-2 w-48 bg-[#1A1A1A] border border-[#333333] z-50 py-1 shadow-2xl">
                                <button
                                  onClick={() => handleMakePublic(f)}
                                  className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A0A0A0] hover:bg-[#b5172c]/10 hover:text-white transition-colors text-left"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" /> Share with Anyone
                                </button>
                                <button disabled className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#444] cursor-not-allowed text-left">
                                  <ShieldCheck className="w-3.5 h-3.5" /> Private Share (Soon)
                                </button>
                                {f.public && (
                                  <button
                                    onClick={() => handleRevokePublic(f.folder_file_id || f.id)}
                                    className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-red-500 hover:bg-red-500/10 transition-colors text-left border-t border-[#333333]"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" /> Revoke Access
                                  </button>
                                )}
                              </div>
                            </>
                          )}
                        </div>

                        <div className="relative">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveMenu(activeMenu === f.id ? null : f.id);
                            }}
                            className={`text-[#757780] hover:text-white transition-colors ${activeMenu === f.id ? 'text-white' : ''}`}
                          >
                            <MoreVertical className="w-5 h-5" />
                          </button>

                          {activeMenu === f.id && (
                            <>
                              <div className="fixed inset-0 z-40" onClick={() => setActiveMenu(null)} />
                              <div className="absolute right-0 top-8 w-40 bg-[#1A1A1A] border border-[#333333] z-50 flex flex-col py-1 shadow-2xl">
                                {f.type === 'folder' ? (
                                  <>
                                    <button onClick={(e) => { e.stopPropagation(); handleFolderAction('rename', f); setActiveMenu(null); }} className="px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A0A0A0] hover:bg-[#b5172c]/10 hover:text-white transition-colors text-left flex items-center gap-3">
                                      <Edit2 className="w-3.5 h-3.5" /> Rename
                                    </button>
                                    <button onClick={(e) => { e.stopPropagation(); handleFolderAction('move', f); setActiveMenu(null); }} className="px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A0A0A0] hover:bg-[#b5172c]/10 hover:text-white transition-colors text-left flex items-center gap-3">
                                      <FolderInput className="w-3.5 h-3.5" /> Move
                                    </button>
                                    <button onClick={(e) => { e.stopPropagation(); handleFolderAction('delete', f); setActiveMenu(null); }} className="px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-red-500 hover:bg-red-500/10 transition-colors text-left border-t border-[#333333] flex items-center gap-3">
                                      <Trash2 className="w-3.5 h-3.5" /> Delete
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button onClick={(e) => { e.stopPropagation(); handleFileMove(f); setActiveMenu(null); }} className="px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A0A0A0] hover:bg-[#b5172c]/10 hover:text-white transition-colors text-left flex items-center gap-3">
                                      <FolderInput className="w-3.5 h-3.5" /> Move
                                    </button>
                                    <button onClick={(e) => { e.stopPropagation(); handleRename(f.folder_file_id || f.id, f.name); setActiveMenu(null); }} className="px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A0A0A0] hover:bg-[#b5172c]/10 hover:text-white transition-colors text-left flex items-center gap-3">
                                      <Edit2 className="w-3.5 h-3.5" /> Rename
                                    </button>
                                    <button className="px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A0A0A0] hover:bg-[#b5172c]/10 hover:text-white transition-colors text-left flex items-center gap-3">
                                      <Info className="w-3.5 h-3.5" /> Details
                                    </button>
                                    <button onClick={(e) => { e.stopPropagation(); handleDelete(f.folder_file_id || f.id); setActiveMenu(null); }} className="px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-red-500 hover:bg-red-500/10 transition-colors text-left border-t border-[#333333] flex items-center gap-3">
                                      <Trash2 className="w-3.5 h-3.5" /> Delete
                                    </button>
                                  </>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}
          </section>
        </main>
      </div>

      {/* SHARE RESULT MODAL */}
      {shareModel.open && (
        <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#1A1A1A] border border-[#b5172c]/40 w-full max-w-xl p-8 relative">
            <div className="absolute inset-0 pointer-events-none opacity-20">
              <div className="modal-accent ma-tl" /><div className="modal-accent ma-tr" />
            </div>
            <button onClick={() => setShareModel({ ...shareModel, open: false })} className="absolute top-4 right-4 text-[#757780] hover:text-white">
              <X className="w-6 h-6" />
            </button>
            <h3 className="text-[#b5172c] font-black uppercase tracking-[0.3em] text-sm mb-2 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" /> Public Access Link
            </h3>
            <p className="text-[#A0A0A0] text-[10px] uppercase font-bold tracking-widest mb-6">Resource: {shareModel.fileName}</p>
            <div className="bg-black/50 border border-[#333333] p-4 flex items-center gap-4 mb-6 group hover:border-[#b5172c]/40 transition-colors">
              <input readOnly value={shareModel.link} className="bg-transparent flex-1 text-xs font-mono text-white outline-none" />
              <button
                onClick={() => { navigator.clipboard.writeText(shareModel.link); alert("Link Copied"); }}
                className="p-2 hover:bg-white/5 text-[#b5172c] transition-all"
              >
                <Copy className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-[#b5172c]/5 border-l-2 border-[#b5172c] text-[10px] text-[#A0A0A0] leading-relaxed uppercase tracking-widest">
              CAUTION: This URL contains a unique decryption fragment (#). Anyone with this link can view the resource. AEGIS server does not store this key.
            </div>
          </div>
        </div>
      )}

      {/* LOGOUT OVERLAY */}
      {stage === 'processing' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px]">
          <div className="absolute inset-0 pointer-events-none">
            <div className="modal-accent ma-tl" /><div className="modal-accent ma-tr" />
            <div className="modal-accent ma-bl" /><div className="modal-accent ma-br" />
          </div>
          <div className="relative z-10 flex flex-col items-center justify-center w-full">
            <div className="mb-12 transform scale-110"><AegisLoader /></div>
            <div className="text-center space-y-6">
              <div className="space-y-3">
                <p className="text-[#b5172c] font-black text-sm tracking-[0.5em] uppercase animate-pulse">Logging Out</p>
                <p className="text-white font-mono text-base font-bold tracking-[0.3em] uppercase">Please Wait...</p>
              </div>
              <div className="space-y-2 pt-4 border-t border-[#b5172c]/20">
                <p className="text-[#cccccc] text-xs font-bold tracking-widest uppercase">Closing Secure Session...</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;