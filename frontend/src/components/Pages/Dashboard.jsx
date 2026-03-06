import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { X } from 'lucide-react';
// Components
import Sidebar from '../Dashboard/Sidebar';
import Header from '../Dashboard/Header';
import SharedVault from '../Dashboard/SharedVault';
import FileRow from '../Dashboard/FileRow';
import ShareModal from '../Dashboard/ShareModal';
import LogoutOverlay from '../Dashboard/LogoutOverlay';
import PrivateShareModal from '../Dashboard/PrivateShareModal';
import ManageShareModal from '../Dashboard/ManageShareModal';
import { useDashboard } from '../Dashboard/useDashboard';

const Dashboard = () => {
  const { vaultType } = useParams();
  const currentVault = vaultType || 'root';

  // 1. Initialize the Brain
  const {
    user, masterKey, stage, files, rootFolder, folderList, sharedData,
    uploading, downloadingId, transferError, setTransferError,
    shareModel, setShareModel, fileInputRef,
    handleUploadClick, handleFileChange, handleDownload, handleDelete, handleRename, handleMove,
    handlePrivateDownload,
    setPrivateShareFile, privateShareFile, handleRevokeAllPrivate, managingFile, setManagingFile, refreshFiles,
    handleCreateFolder, handleFolderAction, handleMakePublic, handleRevokePublic, handleLogout
  } = useDashboard(currentVault);

  // 2. UI-Only States
  const [activeMenu, setActiveMenu] = useState(null);
  const [activeShareMenu, setActiveShareMenu] = useState(null);

  // Helper function
  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // Helper to find the correct Folder Key even when inside the Shared Vault
  const getFolderKeyForModal = (file) => {
    if (!file) return null;
    
    // If we are in the Shared section, look up the parent folder using the file's folder_id
    if (currentVault === 'shared') {
      if (!file.folder_id) return null;
      
      if (file.folder_id === rootFolder?.folder_id || file.folder_id === rootFolder?.id) {
        return rootFolder?.encrypted_folder_key;
      }
      
      const parent = folderList.find(f => f.folder_id === file.folder_id || f.id === file.folder_id);
      return parent?.encrypted_folder_key;
    }
    
    // Normal vault behavior
    return currentVault === 'root' 
      ? rootFolder?.encrypted_folder_key 
      : folderList.find(f => f.folder_id === currentVault || f.id === currentVault)?.encrypted_folder_key;
  };

  return (
    <div className="flex h-screen bg-[#0a0a0a] text-[#FFFFFF] font-['Outfit'] overflow-hidden">
      <div className={`flex w-full h-full transition-all duration-700 ${stage === 'processing' ? 'system-lockdown-blur' : ''}`}>

        <Sidebar currentVault={currentVault} user={user} stage={stage} onLogout={handleLogout} />

        <main className="flex-1 flex flex-col bg-[#1e1e1e]">
          <Header 
            currentVault={currentVault} folderList={folderList}
            onCreateFolder={handleCreateFolder} onUploadClick={handleUploadClick}
            fileInputRef={fileInputRef} onFileChange={handleFileChange}
            uploading={uploading} masterKey={masterKey} rootFolder={rootFolder}
          />

          <section className="p-10 pt-7 flex-1 overflow-y-auto">
            {transferError && (
              <div className="mb-6 p-4 bg-[#b5172c]/10 border border-[#b5172c]/30 text-[#b5172c] text-[10px] font-black flex justify-between items-center">
                <span>{transferError}</span>
                <X className="w-4 h-4 cursor-pointer" onClick={() => setTransferError('')} />
              </div>
            )}

            {currentVault === 'shared' ? (
              <SharedVault sharedData={sharedData} 
                onRevokePublic={handleRevokePublic} 
                onRevokeAllPrivate={handleRevokeAllPrivate} 
                onManageClick={(file) => setManagingFile(file)}
                onPrivateDownload={handlePrivateDownload}
                downloadingId={downloadingId}
                 />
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
                    <FileRow 
                      key={f.id} f={f} formatFileSize={formatFileSize} masterKey={masterKey}
                      downloadingId={downloadingId} handleDownload={handleDownload}
                      activeMenu={activeMenu} setActiveMenu={setActiveMenu}
                      activeShareMenu={activeShareMenu} setActiveShareMenu={setActiveShareMenu}
                      handleMakePublic={handleMakePublic} handleRevokePublic={handleRevokePublic}
                      onPrivateShareClick={() => setPrivateShareFile(f)}
                      handleFolderAction={(action, folder) => {
                        if (action === 'moveFile') {
                          const targetId = prompt("Enter Target Folder ID:");
                          if (targetId) handleMove(f, targetId);
                        } else {
                          handleFolderAction(action, folder);
                        }
                      }}
                      handleRename={handleRename} handleDelete={handleDelete}
                    />
                  ))}
                </div>
              )
            )}
          </section>
        </main>
      </div>

      <ShareModal shareModel={shareModel} setShareModel={setShareModel} />
      <PrivateShareModal 
        isOpen={!!privateShareFile} 
        onClose={() => setPrivateShareFile(null)} 
        fileObj={privateShareFile} 
        masterKey={masterKey} 
        encryptedFolderKey={getFolderKeyForModal(privateShareFile)}
      />

      <ManageShareModal 
         isOpen={!!managingFile}
         onClose={() => setManagingFile(null)}
         fileObj={managingFile}
         onUpdate={refreshFiles}
         onAddUsers={() => {
           // Close manage modal and open the add users modal
           setPrivateShareFile(managingFile);
           setManagingFile(null);
         }}
       />

      <LogoutOverlay stage={stage} />
    </div>
  );
};

export default Dashboard;