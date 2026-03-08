import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from "../context/AuthContext";
import { getFoldersMe, getFolderContents, moveFile, renameFile, deleteFile, createFolder, renameFolder, moveFolder, deleteFolder, getSharingOverview, makeFilePrivate, revokeAllShares, revokeAllFolderShares } from '../../utils/api';
import { uploadFile, downloadFile } from '../../utils/fileTransfer';
import { decryptKeyWithFolderKey, encryptKeyWithFolderKey } from '../../utils/file_crypto';
import { decryptFolderKey, generateAndEncryptFolderKey } from '../../utils/folder_crypto';
import { shareFilePublicly, downloadPrivateFile } from '../../utils/shareTransfer';
import { getFolderTree, makeFolderPublic, makeFolderPrivate } from '../../utils/api';
import { buildHierarchicalPayload } from '../../utils/shareTransfer';

// --- HELPER: Read directly from IndexedDB ---
const getFromAegisDB = (key) => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("AegisDB");
    
    request.onerror = () => reject("Failed to open AegisDB");
    
    request.onsuccess = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains("session")) {
        db.close(); // <--- ADD THIS
        return resolve(null);
      }
      
      const transaction = db.transaction(["session"], "readonly");
      const store = transaction.objectStore("session");
      const getReq = store.get(key);
      
      getReq.onsuccess = () => {
        resolve(getReq.result);
        db.close(); // <--- ADD THIS
      };
      
      getReq.onerror = () => {
        reject("Failed to read key from session store");
        db.close(); // <--- ADD THIS
      };
    };
  });
};

export const useDashboard = (currentVault) => {
  const { user, logout, masterKey } = useAuth();
  const navigate = useNavigate();

  // States
  const [stage, setStage] = useState('idle');
  const [files, setFiles] = useState([]);
  const [rootFolder, setRootFolder] = useState(null);
  const [folderList, setFolderList] = useState([]);
  const [sharedData, setSharedData] = useState({ public_assets: [], received_assets: [], sent_assets: [] });
  const [uploading, setUploading] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);
  const [transferError, setTransferError] = useState('');
  
  // UI States managed by hook for convenience
  const [shareModel, setShareModel] = useState({ open: false, link: '', fileName: '' });
  const [managingItem, setManagingItem] = useState(null);
  const [privateShareItem, setPrivateShareItem] = useState(null);
  const fileInputRef = useRef(null);

  // Caches
  const folderListCache = useRef({ data: [], timestamp: 0 });
  const folderContentCache = useRef({}); 
  const CACHE_DURATION = 5 * 60 * 1000;

  // --- DATA FETCHING ---
  const refreshFiles = async () => {
    if (currentVault === 'shared') {
      try {
        const data = await getSharingOverview();
        setSharedData(data);
      } catch (e) { setTransferError('Failed to refresh'); }
      return;
    }
    try {
      let targetId = currentVault === 'root' ? rootFolder?.folder_id : currentVault;
      if (targetId) {
        const contents = await getFolderContents(targetId);
        const merged = [...contents.folders, ...contents.files].filter(f => f.folder_id !== targetId);
        setFiles(merged);
        folderContentCache.current[targetId] = { data: merged, timestamp: Date.now() };
      }
    } catch (e) { setTransferError(e?.message || 'Failed to refresh files'); }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const now = Date.now();
        let list = [];
        if (folderListCache.current.data.length > 0 && (now - folderListCache.current.timestamp < CACHE_DURATION)) {
          list = folderListCache.current.data;
        } else {
          list = await getFoldersMe();
          if (!cancelled) folderListCache.current = { data: list, timestamp: now };
        }
        if (cancelled) return;
        setFolderList(list);
        
        const root = list.find((f) => f.parent_id == null);
        if (root) setRootFolder(root);

        if (currentVault === 'shared') {
          setFiles([]);
          const data = await getSharingOverview();
          if (!cancelled) setSharedData(data);
        } else {
          const targetId = currentVault === 'root' ? root?.folder_id : currentVault;
          if (targetId) {
            const cachedContent = folderContentCache.current[targetId];
            if (cachedContent && (now - cachedContent.timestamp < CACHE_DURATION)) {
              if (!cancelled) setFiles(cachedContent.data);
            } else {
              const contents = await getFolderContents(targetId);
              const merged = [...contents.folders, ...contents.files].filter(f => f.folder_id !== targetId);
              folderContentCache.current[targetId] = { data: merged, timestamp: now };
              if (!cancelled) setFiles(merged);
            }
          }
        }
      } catch (e) {
        if (!cancelled) setTransferError('System synchronization failed.');
      }
    })();
    return () => { cancelled = true; };
  }, [currentVault, rootFolder?.folder_id]);

  // --- FILE ACTIONS ---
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
      if (folderObj) { targetId = folderObj.folder_id; targetKey = folderObj.encrypted_folder_key; }
      else return setTransferError('Invalid folder');
    } else if (currentVault === 'shared') {
      return setTransferError('Cannot upload in shared folder');
    }

    setUploading(true);
    setTransferError('');
    try {
      await uploadFile(file, { folderId: targetId, encryptedFolderKey: targetKey }, masterKey);
      if (folderContentCache.current[targetId]) delete folderContentCache.current[targetId];
      await refreshFiles();
    } catch (err) { setTransferError(err?.message || 'Upload failed'); } 
    finally { setUploading(false); }
  };

  const handleDownload = async (folderFileId) => {
    if (!masterKey || downloadingId) return;
    setDownloadingId(folderFileId);
    setTransferError('');
    try { await downloadFile(folderFileId, masterKey); } 
    catch (err) { setTransferError(err?.message || 'Download failed'); } 
    finally { setDownloadingId(null); }
  };

  const handleDelete = async (fileId) => {
    if (!confirm("Confirm to Delete this file")) return;
    try {
      setFiles(files.filter(f => (f.folder_file_id || f.id) !== fileId));
      await deleteFile(fileId);
      await refreshFiles();
    } catch (err) { setTransferError(err?.message || 'Deletion Failed'); await refreshFiles(); }
  };

  const handleRename = async (fileId, currentName) => {
    // 1. Separate the base name from the extension
    const lastDotIndex = currentName.lastIndexOf('.');
    // Make sure it's an actual extension and not just a hidden file (like .env)
    const hasExtension = lastDotIndex > 0; 
    
    const baseName = hasExtension ? currentName.substring(0, lastDotIndex) : currentName;
    const extension = hasExtension ? currentName.substring(lastDotIndex) : '';

    // 2. Prompt the user with ONLY the base name
    const newBaseName = prompt(`Enter new name (the ${extension} extension is preserved):`, baseName);
    
    // 3. Cancel if they close the prompt or leave it blank
    if (!newBaseName || newBaseName.trim() === '' || newBaseName === baseName) return;

    // 4. Glue the extension back on!
    const finalName = newBaseName.trim() + extension;

    try {
      // 5. Update UI and Backend with the safe name
      setFiles(files.map(f => (f.folder_file_id || f.id) === fileId ? { ...f, name: finalName } : f));
      await renameFile(fileId, finalName);
    } catch (err) { 
      setTransferError(err?.message || 'Rename Failed'); 
      await refreshFiles(); 
    }
  };

  const handleMove = async (fileObj, targetFolderId) => {
    if (!masterKey) return;
    const targetFolder = folderList.find(f => f.folder_id === targetFolderId);
    if (!targetFolder) return setTransferError("Target folder not found.");

    try {
      const sourceFolderKey = await decryptFolderKey(rootFolder.encrypted_folder_key, masterKey);
      const rawFileKey = await decryptKeyWithFolderKey(fileObj.encrypted_folder_key, sourceFolderKey);
      const targetFolderKey = await decryptKeyWithFolderKey(targetFolder.encrypted_folder_key, masterKey);
      const newEncryptedKeyObj = await encryptKeyWithFolderKey(rawFileKey, targetFolderKey);
      
      await moveFile(fileObj.folder_file_id || fileObj.id, targetFolderId, JSON.stringify(newEncryptedKeyObj));
      
      setFiles(files.filter(f => (f.folder_file_id || f.id) !== (fileObj.folder_file_id || fileObj.id)));
      if (folderContentCache.current[targetFolderId]) delete folderContentCache.current[targetFolderId];
      alert("File moved successfully!");
    } catch (err) { setTransferError(err?.message || 'Failed to move file'); }
  };

  // --- FOLDER ACTIONS ---
  const handleCreateFolder = async () => {
    if (!masterKey || !rootFolder) return;
    const name = prompt("Enter Folder Name:");
    if (!name) return;

    try {
      let parentFolderId = currentVault === 'root' ? rootFolder.folder_id : currentVault;
      const keyData = generateAndEncryptFolderKey(masterKey);
      const newFolder = await createFolder({ name, parent_folder_id: parentFolderId, encrypted_folder_key: JSON.stringify(keyData) });
      
      const updatedList = [...folderList, newFolder];
      setFolderList(updatedList);
      folderListCache.current = { data: updatedList, timestamp: Date.now() };
      await refreshFiles();
    } catch (err) { setTransferError(err?.message || 'Failed to create folder'); }
  };

  const handleFolderAction = async (action, folderObj) => {
    const folderId = folderObj.folder_id;
    try {
      if (action === 'rename') {
        const newName = prompt("Enter new name", folderObj.name);
        if (newName) { await renameFolder(folderId, newName); await refreshFiles(); }
      } else if (action === 'delete') {
        if (confirm("Delete folder and all contents?")) { await deleteFolder(folderId); await refreshFiles(); }
      } else if (action === 'move') {
        const targetParentId = prompt("Enter Target Folder ID:");
        if (targetParentId) { await moveFolder(folderId, targetParentId); await refreshFiles(); }
      }
    } catch (err) { setTransferError(err?.message || 'Folder action failed'); await refreshFiles(); }
  };

  // --- SHARE ACTIONS ---
  // --- SHARE ACTIONS ---
  const handleMakePublic = async (itemObj) => {
    try {
      const isFile = itemObj.type !== 'folder';
      let link = '';
      
      // --- THE CACHE BUSTER ---
      // Force all folders to fetch fresh data on next visit
      folderContentCache.current = {}; 

      if (isFile) {
        let targetFolder = currentVault === 'root' ? rootFolder : folderList.find(f => f.folder_id === currentVault);
        link = await shareFilePublicly(itemObj, targetFolder, masterKey);
      } else {
        const folderId = itemObj.folder_id || itemObj.id;
        const treeResponse = await getFolderTree(folderId);
        const { shareKeyHex, apiPayload } = await buildHierarchicalPayload(treeResponse.tree, folderId, masterKey);
        await makeFolderPublic(folderId, apiPayload);
        link = `${window.location.origin}/share/folder/${folderId}#${shareKeyHex}`;
      }

      setFiles(prevFiles => prevFiles.map(f => 
        (f.folder_file_id || f.folder_id || f.id) === (itemObj.folder_file_id || itemObj.folder_id || itemObj.id) 
          ? { ...f, public: true, public_encrypted_key_hash: isFile ? "pending" : null, public_folder_key: !isFile ? "pending" : null } 
          : f
      ));

      setShareModel({ open: true, link, fileName: itemObj.name });
      refreshFiles();

    } catch (err) { 
      console.error("Public sharing error:", err);
      setTransferError(err.message || "Sharing failed"); 
    }
  };

  
  
  const handleRevokePublic = async (itemObj) => {
    try {
      const isFile = itemObj.type !== 'folder';
      const itemId = itemObj.folder_file_id || itemObj.folder_id || itemObj.id;

      // Force the cache buster
      folderContentCache.current = {}; 

      // 1. Optimistically update the Root Vault UI
      setFiles(prevFiles => prevFiles.map(f => 
        (f.folder_file_id || f.folder_id || f.id) === itemId 
          ? { ...f, public: false, public_folder_key: null, public_encrypted_key_hash: null } 
          : f
      ));

      // 2. Optimistically update the Shared Vault UI (This fixes the double-click bug!)
      setSharedData(prev => ({
        ...prev,
        public_assets: prev.public_assets.filter(asset => asset.id !== itemId)
      }));

      // 3. Perform the actual database deletion
      if (isFile) {
        await makeFilePrivate(itemId);
      } else {
        await makeFolderPrivate(itemId);
      }
      
      await refreshFiles(); // Added 'await' to prevent race conditions

    } catch (err) { 
      console.error("Revocation error:", err);
      setTransferError(err.message || "Revocation failed"); 
      await refreshFiles(); // Revert UI if the server fails
    }
  };
  
  const handleRevokeAllPrivate = async (itemObj) => {
    if (!window.confirm("Are you sure you want to revoke access for ALL operators?")) return;
    try {
      const isFolder = itemObj.type === 'folder';
      
      // Since this is ONLY triggered from the Shared Vault, the ID is always 'id'
      const itemId = itemObj.id;

      folderContentCache.current = {}; 

      // Optimistically update the Shared Vault UI
      setSharedData(prev => ({
        ...prev,
        sent_assets: prev.sent_assets.filter(asset => asset.id !== itemId)
      }));

      if (isFolder) {
        await revokeAllFolderShares(itemId);
      } else {
        await revokeAllShares(itemId);
      }
      
      await refreshFiles(); 
    } catch (err) {
      setTransferError(err.message || "Failed to revoke all access.");
      await refreshFiles(); 
    }
  };

  const handlePrivateDownload = async (fileId) => {
    if (!masterKey || downloadingId) return;
    
    setDownloadingId(fileId);
    setTransferError('');

    try {
      // 1. Fetch the RSA private key directly from IndexedDB
      let rawRsaKey = await getFromAegisDB('rsa_encrypted_private_key');

      // Fallback in case indexedDB failed but it is loaded in context
      if (!rawRsaKey && user?.rsa_encrypted_private_key) {
        rawRsaKey = user.rsa_encrypted_private_key;
      }

      if (!rawRsaKey) {
        throw new Error("RSA Private Key is missing from local storage. Please re-authenticate.");
      }

      // 2. ROBUST UNWRAPPING: Handle double or triple stringified JSON
      let parsedRsaKey = rawRsaKey;
      let parseAttempts = 0;
      
      // Keep parsing as long as it's a string, up to 3 times
      while (typeof parsedRsaKey === 'string' && parseAttempts < 3) {
        try {
          parsedRsaKey = JSON.parse(parsedRsaKey);
          parseAttempts++;
        } catch (e) {
          break; // Stop if it's a normal string that can't be parsed
        }
      }

      // Quick sanity check to ensure it successfully became an object
      if (!parsedRsaKey || !parsedRsaKey.iv || !parsedRsaKey.encryptedPrivateKey) {
        console.error("Parsed RSA Key Result:", parsedRsaKey);
        throw new Error("Failed to parse RSA key properties from storage.");
      }

      // 3. Execute the Zero-Knowledge Download Pipeline
      // Pass the fully parsed object instead of the string!
      await downloadPrivateFile(fileId, masterKey, parsedRsaKey);
      
    } catch (err) {
      console.error("Private download error: ", err);
      setTransferError(err?.message || 'Private download failed.');
    } finally {
      setDownloadingId(null);
    }
  };

  // --- AUTH ACTIONS ---
  const handleLogout = async () => {
    if (stage === 'processing') return;
    setStage('processing');
    setTimeout(async () => {
      try { await logout(); setStage('idle'); navigate('/'); } 
      catch (error) { setStage('idle'); }
    }, 3900);
  };

  return {
    user, masterKey, stage, files, rootFolder, folderList, sharedData,
    uploading, downloadingId, transferError, setTransferError,
    shareModel, setShareModel, fileInputRef,
    handleUploadClick, handleFileChange, handleDownload, handleDelete, handleRename, handleMove,
    handlePrivateDownload,
    handleRevokeAllPrivate, managingItem, setManagingItem, privateShareItem, setPrivateShareItem, refreshFiles,
    handleCreateFolder, handleFolderAction, handleMakePublic, handleRevokePublic, handleLogout
  };
};