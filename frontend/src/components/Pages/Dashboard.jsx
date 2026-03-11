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
import AegisModal from '../Dashboard/AegisModal';
import { useDashboard } from '../Dashboard/useDashboard';

const Dashboard = () => {
  const { vaultType } = useParams();
  const currentVault = vaultType || 'root';

  const {
    user, masterKey, stage, files, rootFolder, folderList, sharedData,
    uploading, downloadingId, transferError, setTransferError,
    shareModel, setShareModel, fileInputRef,
    handleUploadClick, handleFileChange, handleDownload, handleDelete, handleRename, handleMove,
    handlePrivateDownload, handleDetails, setPrivateShareItem, privateShareItem, managingItem, setManagingItem,
    handleRevokeAllPrivate, refreshFiles,
    handleCreateFolder, handleFolderAction, handleMakePublic, handleRevokePublic, handleLogout,
    modalConfig, closeModal
  } = useDashboard(currentVault);

  const [activeMenu, setActiveMenu] = useState(null);
  const [activeShareMenu, setActiveShareMenu] = useState(null);

  // NEW: State to control the mobile sidebar
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getFolderKeyForModal = (file) => {
    if (!file) return null;
    if (currentVault === 'shared') {
      if (!file.folder_id) return null;
      if (file.folder_id === rootFolder?.folder_id || file.folder_id === rootFolder?.id) {
        return rootFolder?.encrypted_folder_key;
      }
      const parent = folderList.find(f => f.folder_id === file.folder_id || f.id === file.folder_id);
      return parent?.encrypted_folder_key;
    }
    return currentVault === 'root'
      ? rootFolder?.encrypted_folder_key
      : folderList.find(f => f.folder_id === currentVault || f.id === currentVault)?.encrypted_folder_key;
  };

  return (
    <div className="flex h-screen bg-[#0a0a0a] text-[#FFFFFF] font-['Outfit'] overflow-hidden relative">
      <div className={`flex w-full h-full transition-all duration-700 ${stage === 'processing' ? 'system-lockdown-blur' : ''}`}>

        {/* NEW: Mobile Overlay Backdrop */}
        {isMobileMenuOpen && (
          <div
            className="fixed inset-0 bg-black/80 z-40 md:hidden backdrop-blur-sm"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}

        {/* Pass mobile states to Sidebar */}
        <Sidebar
          currentVault={currentVault} user={user} stage={stage} onLogout={handleLogout}
          isMobileMenuOpen={isMobileMenuOpen} setIsMobileMenuOpen={setIsMobileMenuOpen}
        />

        <main className="flex-1 flex flex-col bg-[#1e1e1e] w-full overflow-hidden">
          {/* Pass toggle function to Header */}
          <Header
            currentVault={currentVault} folderList={folderList}
            onCreateFolder={handleCreateFolder} onUploadClick={handleUploadClick}
            fileInputRef={fileInputRef} onFileChange={handleFileChange}
            uploading={uploading} masterKey={masterKey} rootFolder={rootFolder}
            onMenuClick={() => setIsMobileMenuOpen(true)}
          />

          {/* Adjusted padding for mobile */}
          <section className="p-4 md:p-10 pt-7 flex-1 overflow-y-auto overflow-x-hidden">
            {transferError && (
              <div className="mb-6 p-4 bg-[#b5172c]/10 border border-[#b5172c]/30 text-[#b5172c] text-[10px] font-black flex justify-between items-center">
                <span>{transferError}</span>
                <X className="w-4 h-4 cursor-pointer" onClick={() => setTransferError('')} />
              </div>
            )}

            {currentVault === 'shared' ? (
              <SharedVault
                sharedData={sharedData}
                onRevokePublic={handleRevokePublic}
                onRevokeAllPrivate={handleRevokeAllPrivate}
                onManageClick={(item) => setManagingItem(item)} // <-- Changed here
                onPrivateDownload={handlePrivateDownload}
                downloadingId={downloadingId}
              />
            ) : (
              files.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 border border-[#333333] border-dashed">
                  <p className="text-[#505258] font-black uppercase tracking-[0.3em] text-[10px] text-center px-4">
                    {currentVault === 'root' ? 'ROOT VAULT IS EMPTY' : 'FOLDER IS EMPTY'}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2 w-full">
                  {/* Note: I added a temporary min-w to prevent the grid from crushing until we fix FileRow next! */}
                  <div className="grid grid-cols-12 px-4 md:px-6 py-3 text-[10px] md:text-[11px] font-black text-[#505258] uppercase tracking-[0.3em] border-b border-[#333333]">
                    <div className="col-span-8 md:col-span-7">File Name</div>
                    <div className="col-span-2 text-center hidden md:block">Size</div>
                    <div className="col-span-1 text-center hidden md:block">Timestamp</div>
                    <div className="col-span-4 md:col-span-2 text-right pr-2 md:pr-4">Actions</div>
                  </div>

                  {files.map((f) => (
                    <FileRow
                      key={f.id || f.folder_id || f.folder_file_id} f={f} formatFileSize={formatFileSize} masterKey={masterKey}
                      downloadingId={downloadingId} handleDownload={handleDownload}
                      activeMenu={activeMenu} setActiveMenu={setActiveMenu}
                      activeShareMenu={activeShareMenu} setActiveShareMenu={setActiveShareMenu}
                      handleMakePublic={handleMakePublic} handleRevokePublic={handleRevokePublic}
                      onPrivateShareClick={() => setPrivateShareItem(f)}
                      handleFolderAction={(action, folder) => {
                        if (action === 'moveFile') {
                          handleMove(f);
                        } else {
                          handleFolderAction(action, folder);
                        }
                      }}
                      handleRename={handleRename} handleDelete={handleDelete}
                      handleDetails={handleDetails}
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
        isOpen={!!privateShareItem}
        onClose={() => setPrivateShareItem(null)}
        itemObj={privateShareItem}
        masterKey={masterKey}
        encryptedFolderKey={getFolderKeyForModal(privateShareItem)}
      />

      <ManageShareModal
        isOpen={!!managingItem}
        onClose={() => setManagingItem(null)}
        itemObj={managingItem}
        onUpdate={refreshFiles}
        onAddUsers={() => {
          setPrivateShareItem(managingItem);
          setManagingItem(null);
        }}
      />
      <AegisModal
        isOpen={modalConfig.isOpen}
        onClose={closeModal}
        title={modalConfig.title}
        message={modalConfig.message}
        type={modalConfig.type}
        inputValue={modalConfig.inputValue}
        onConfirm={modalConfig.onConfirm}
        icon={modalConfig.icon}
        folders={modalConfig.folders}
        details={modalConfig.details}
        initialSelectedId={modalConfig.initialSelectedId}
      />
      <LogoutOverlay stage={stage} />
    </div>
  );
};

export default Dashboard;