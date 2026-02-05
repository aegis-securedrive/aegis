import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import AegisLoader from '../Shared/AegisLoader';
import { getFoldersMe, getFolderFiles, moveFile, renameFile, deleteFile, createFolder, renameFolder, moveFolder, deleteFolder } from '../../utils/api';
import { uploadFile, downloadFile } from '../../utils/fileTransfer';
import { useParams, Link } from 'react-router-dom';
import { FileText, Download, Share2, MoreVertical, Edit2, FolderInput,FolderPlus, Info, Trash2, Loader2, Shield, Share, Folder } from 'lucide-react';
import { decryptKeyWithFolderKey, encryptKeyWithFolderKey } from '../../utils/file_crypto';
import { decryptFolderKey, generateAndEncryptFolderKey } from '../../utils/folder_crypto';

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

      await moveFile(fileObj.folder_file_id || fileObj.id, targetFolderId, newEncryptedKey);
      await refreshFiles();
    } catch (err) {
      console.log("Error in moving file: ", err);
      setTransferError(err?.message || 'Failed to move file');
    }
  }

  const handleDelete = async (fileId) => {
    if (!confirm("Confirm to Delete this file")) return;

    try {
      setFiles(prev => prev.filter(f => (f.folder_file_id || f.id) !== fileId));

      await deleteFile(fileId);
      await refreshFiles();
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
      setFiles(prev => prev.map(f => (f.folder_file_id || f.id) === fileId ? { ...f, name: newName } : f));

      await renameFile(fileId, newName);
      await refreshFiles();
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
      let parentUserFolderId = rootFolder.id;

      if (currentVault !== 'root' && currentVault !== 'shared') {

        const currentFolderObj = folderList.find(f => f.folder_id === currentVault);
        if (currentFolderObj) {
          parentUserFolderId = currentFolderObj.id;
        } else {
          setTransferError("Could not verify parent folder identity.");
          return;
        }
      }

      const keyData = generateAndEncryptFolderKey(masterKey);

      await createFolder({
        name: name,
        parent_user_folder_id: parentUserFolderId,
        encrypted_folder_key: JSON.stringify(keyData)
      });
      await refreshFiles();
    } catch (err) {
      setTransferError(err?.message || 'Failed to create folder');
    }
  };


  const handleFolderAction = async (action, folderObj) => {

    try {
      const folderId = folderObj.folder_id;

      if (action == 'rename') {
        const newName = prompt("Enter new name", folderObj.name);
        if (newName) {
          // Optimistic Update
          setFiles(prev => prev.map(f => f.folder_id === folderId ? { ...f, name: newName } : f));

          await renameFolder(folderId, newName);
          await refreshFiles();
        }
      }
      else if (action == 'delete') {
        if (confirm("Delete this folder and all contents?")) {
          setFiles(prev => prev.filter(f => f.folder_id !== folderId));

          await deleteFolder(folderId);
          await refreshFiles();
        }
      }
      else if (action == 'move') {
        const targetId = prompt("Enter Target Folder ID:");
        if (targetId) {
          await moveFolder(folderId, targetId);
          await refreshFiles();
        }
      }
    } catch (err) {
      console.error("Folder action error:", err);
      setTransferError(err?.message || 'Folder action failed');
      await refreshFiles();
    }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await getFoldersMe();
        if (cancelled) return;
        setFolderList(list);

        const root = list.find((f) => f.parent_id == null);
        if (root) setRootFolder(root);

        setFiles([]);


        if (currentVault === 'root' && root) {
          const fileList = await getFolderFiles(root.folder_id);
          if (!cancelled) setFiles(fileList);
        } else if (currentVault === 'shared') {
          setFiles([]); //shared vault
        }
        else {
          try {
            const fileList = await getFolderFiles(currentVault);
            if (!cancelled) setFiles(fileList);
          }
          catch (err) {
            console.error(err);
            setTransferError(err?.message || 'Failed to load files');
          }
        }
      } catch (e) {
        setTransferError('System synchronization failed.');
      }
    })();
    return () => { cancelled = true; };
  }, [currentVault]);



  const refreshFiles = async () => {
    if (currentVault === 'shared') return;

    try {
      let targetId = null;

      if (currentVault === 'root') {
        if (!rootFolder) return;
        targetId = rootFolder.folder_id;
      } else {
        targetId = currentVault;
      }
      if (targetId) {
        const list = await getFolderFiles(targetId);
        setFiles(list);
      }

      const folders = await getFoldersMe();
      setFolderList(folders);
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

    let targetId= rootFolder.folder_id;
    let targetKey=rootFolder.encrypted_folder_key;

    if(currentVault !=='root' && currentVault!=='shared'){
      const folderObj=folderList.find(f=>f.folder_id=== currentVault);
      if(folderObj){
        targetId=folderObj.folder_id;
        targetKey=folderObj.encrypted_folder_key;
      }
      else{
        setTransferError('Invalid folder');
        return;
      }
    }
    else if(currentVault==='shared'){
      setTransferError('Cannot upload in shared folder');
      return;
    }

    setUploading(true);
    setTransferError('');
    try {
      await uploadFile(file, {
        folderId:targetId,
        encryptedFolderKey: targetKey,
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
            <div className="flex items-center gap-2">
              <nav className="flex items-center text-sm font-black uppercase tracking-widest text-[#757780]">
                <button
                  onClick={() => navigate('/dashboard/root')}
                  className={`hover:text-white transition-colors ${currentVault === 'root' ? 'text-white' : ''}`}
                >
                  Root
                </button>
                {currentVault !== 'root' && currentVault !== 'shared' && (() => {
                  // Calculate breadcrumbs by traversing up from current folder
                  const crumbs = [];
                  let curr = folderList.find(f => f.folder_id === currentVault);
                  while (curr && curr.parent_id) { // Stop at root (parent_id is null)
                    crumbs.unshift(curr);
                    curr = folderList.find(f => f.id === curr.parent_id);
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
                title="Create New Folder"
                className="group p-3 border border-[#333333] rounded-[4px] hover:border-[#b5172c] transition-all"
              >
                <FolderPlus className="w-5 h-5 text-[#757780] group-hover:text-[#b5172c]" />
              </button>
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

          <section className="p-10 pt-7 flex-1 overflow-y-auto">
            {transferError && (
              <div className="mb-6 p-4 bg-[#b5172c]/10 border border-[#b5172c]/30 text-[#b5172c] text-[10px] font-black uppercase tracking-widest">
                {transferError}
              </div>
            )}

            {files.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 border border-[#333333] border-dashed">
                <p className="text-[#505258] font-black uppercase tracking-[0.3em] text-[10px]">
                  {currentVault === 'root'
                    ? 'ROOT VAULT IS EMPTY'
                    : currentVault === 'shared'
                      ? 'NO SHARED RESOURCES FOUND'
                      : 'FOLDER IS EMPTY'}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {/* Header Row */}
                <div className="grid grid-cols-12 px-6 py-3 text-[11px] font-black text-[#505258] uppercase tracking-[0.3em] border-b border-[#333333]">
                  <div className="col-span-7 text-left">File Name</div>
                  <div className="col-span-2 text-center">Size</div>
                  <div className="col-span-1 text-center">Timestamp</div>
                  <div className="col-span-2 text-right pr-4">Actions</div>
                </div>

                {/* File Rows */}
                {files.map((f) => (
                  <div key={f.id} className="grid grid-cols-12 items-center px-6 py-5 bg-[#1A1A1A]/40 border border-[#333333] hover:border-[#b5172c]/40 transition-all group relative">
                    <div className="col-span-7 flex items-center gap-4">
                      {f.type === 'folder' ? (
                        <Folder className="text-yellow-500 w-5 h-5 fill-yellow-500/20" />
                      ) : (
                        <FileText className="text-[#757780] group-hover:text-[#b5172c] transition-colors w-5 h-5" />
                      )}

                      <div className="flex flex-col cursor-pointer" onClick={() => f.type === 'folder' && navigate(`/dashboard/${f.folder_id}`)}>
                        <span className="text-sm font-black text-white uppercase tracking-wider truncate">{f.name}</span>
                        <span className="text-[9px] text-[#505258] font-bold uppercase tracking-widest">
                          UID: {f.id.slice(0, 8)}...
                        </span>
                      </div>
                    </div>

                    <div className="col-span-2 flex justify-center">
                      <span className="text-[11px] font-bold text-[#757780] uppercase tracking-widest">
                        {f.size ? formatFileSize(f.size) : 'Unknown'}
                      </span>
                    </div>

                    <div className="col-span-1 flex flex-col items-center text-center">
                      <span className="text-[11px] font-black text-[#757780] uppercase tracking-widest">
                        {new Date(f.created_at).toLocaleDateString()}
                      </span>
                      <span className="text-[11px] font-bold text-[#505258] uppercase tracking-[0.2em]">
                        {new Date(f.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    <div className="col-span-2 flex justify-end items-center gap-4 relative">
                      {/* Download Action */}
                      <button
                        onClick={() => handleDownload(f.folder_file_id || f.id)}
                        disabled={!masterKey || downloadingId !== null}
                        className="text-[#757780] hover:text-[#b5172c] transition-colors disabled:opacity-50"
                        title="Download"
                      >
                        {downloadingId === (f.folder_file_id || f.id) ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <Download className="w-5 h-5" />
                        )}
                      </button>

                      {/* Share Action*/}
                      <button
                        className="text-[#757780] hover:text-[#b5172c] transition-colors"
                        title="Share"
                      >
                        <Share2 className="w-5 h-5" />
                      </button>

                      {/* More Menu Trigger */}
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

                        {/* Dropdown Menu */}
                        {activeMenu === f.id && (
                          <>
                            <div
                              className="fixed inset-0 z-40"
                              onClick={() => setActiveMenu(null)}
                            />
                            <div className="absolute right-0 top-8 w-40 bg-[#1A1A1A] border border-[#333333] z-50 flex flex-col py-1 shadow-2xl">

                              {/* FOLDER ACTIONS */}
                              {f.type === 'folder' ? (
                                <>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleFolderAction('rename', f);
                                      setActiveMenu(null);
                                    }}
                                    className="flex items-center gap-3 px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A0A0A0] hover:bg-[#b5172c]/10 hover:text-white transition-colors text-left"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" /> Rename
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleFolderAction('move', f);
                                      setActiveMenu(null);
                                    }}
                                    className="flex items-center gap-3 px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A0A0A0] hover:bg-[#b5172c]/10 hover:text-white transition-colors text-left"
                                  >
                                    <FolderInput className="w-3.5 h-3.5" /> Move
                                  </button>
                                  <div className="h-[1px] bg-[#333333] my-1" />
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleFolderAction('delete', f);
                                      setActiveMenu(null);
                                    }}
                                    className="flex items-center gap-3 px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-red-500 hover:bg-red-500/10 transition-colors text-left border-t border-[#333333] mt-1"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" /> Delete
                                  </button>
                                </>
                              ) : (
                                /* FILE ACTIONS */
                                <>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRename(f.folder_file_id || f.id, f.name || f.file_name);
                                      setActiveMenu(null);
                                    }}
                                    className="flex items-center gap-3 px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A0A0A0] hover:bg-[#b5172c]/10 hover:text-white transition-colors text-left"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" /> Rename
                                  </button>
                                  <div className="h-[1px] bg-[#333333] my-1" />
                                  <button
                                    className="flex items-center gap-3 px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A0A0A0] hover:bg-[#b5172c]/10 hover:text-white transition-colors text-left"
                                  >
                                    <Info className="w-3.5 h-3.5" /> Details
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDelete(f.folder_file_id || f.id);
                                      setActiveMenu(null);
                                    }}
                                    className="flex items-center gap-3 px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-red-500 hover:bg-red-500/10 transition-colors text-left border-t border-[#333333] mt-1"
                                  >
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
            )}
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