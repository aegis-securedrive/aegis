import React, { useState, useEffect } from 'react';
import { X, Users, Trash2, Loader2, UserPlus, Folder, FileText } from 'lucide-react';
import { 
  getFileShares, revokeSingleShare, revokeAllShares,
  getFolderShares, revokeSingleFolderShare, revokeAllFolderShares 
} from '../../utils/api';

const ManageShareModal = ({ isOpen, onClose, itemObj, onUpdate, onAddUsers }) => {
  const [activeShares, setActiveShares] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // --- THE FIX: Strict Type-Based ID Extraction ---
  const isFolder = itemObj?.type === 'folder';
  const itemId = isFolder 
    ? (itemObj?.folder_id || itemObj?.id) 
    : (itemObj?.folder_file_id || itemObj?.id);

  useEffect(() => {
    if (isOpen && itemObj) {
      fetchShares();
    }
  }, [isOpen, itemObj]);

  const fetchShares = async () => {
    setLoading(true);
    setError('');
    try {
      const data = isFolder 
        ? await getFolderShares(itemId) 
        : await getFileShares(itemId); 
      setActiveShares(data);
    } catch (err) {
      setError("Failed to load active authorizations.");
    } finally {
      setLoading(false);
    }
  };

  const handleRevokeSingle = async (shareId) => {
    try {
      isFolder 
        ? await revokeSingleFolderShare(shareId) 
        : await revokeSingleShare(shareId);
      
      setActiveShares(activeShares.filter(s => s.share_id !== shareId));
      if (onUpdate) onUpdate(); // Refresh the Shared Vault in the background
    } catch (err) {
      setError("Failed to revoke user access.");
    }
  };

  const handleRevokeAll = async () => {
    if (!window.confirm("Are you sure you want to revoke access for ALL operators?")) return;
    try {
      isFolder 
        ? await revokeAllFolderShares(itemId) 
        : await revokeAllShares(itemId);
      
      setActiveShares([]);
      if (onUpdate) onUpdate();
      onClose(); // Close modal since no shares are left
    } catch (err) {
      setError("Failed to revoke all access.");
    }
  };

  if (!isOpen || !itemObj) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#1A1A1A] border border-[#333333] w-full max-w-xl p-8 relative shadow-2xl">
        <div className="absolute top-0 left-0 w-full h-1 bg-blue-500" />
        
        <button onClick={onClose} className="absolute top-4 right-4 text-[#757780] hover:text-white">
          <X className="w-5 h-5" />
        </button>

        <h3 className="text-white font-black uppercase tracking-[0.2em] text-sm mb-2 flex items-center gap-2">
          <Users className="w-5 h-5 text-blue-500" /> Manage Authorizations
        </h3>
        
        <div className="flex items-center gap-2 mb-6 border-b border-[#333] pb-4">
          {isFolder ? <Folder className="w-4 h-4 text-yellow-500" /> : <FileText className="w-4 h-4 text-[#757780]" />}
          <p className="text-[#A0A0A0] text-[10px] uppercase font-bold tracking-widest">
            Resource: <span className="text-white">{itemObj.name}</span>
          </p>
        </div>

        {error && <p className="text-red-500 text-[10px] font-bold uppercase mb-4 p-3 bg-red-500/10 border border-red-500/30">{error}</p>}

        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-[#757780]" /></div>
        ) : (
          <div className="space-y-4">
            <div className="max-h-64 overflow-y-auto space-y-2 pr-2">
              {activeShares.length === 0 ? (
                <p className="text-[#505258] text-[10px] uppercase font-bold italic py-4 border border-dashed border-[#333] text-center">
                  No active authorizations found.
                </p>
              ) : (
                activeShares.map(share => (
                  <div key={share.share_id} className="flex items-center justify-between p-3 bg-black/40 border border-[#333] hover:border-[#555] transition-colors">
                    <div className="flex flex-col">
                      <span className="text-xs font-black text-white uppercase tracking-wider">{share.username}</span>
                      <span className="text-[9px] text-[#A0A0A0] font-mono">{share.email}</span>
                    </div>
                    <button 
                      onClick={() => handleRevokeSingle(share.share_id)}
                      className="p-2 text-[#757780] hover:text-red-500 hover:bg-red-500/10 border border-transparent hover:border-red-500/30 transition-all"
                      title="Revoke Access"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex gap-4 mt-6 pt-4 border-t border-[#333]">
              <button 
                onClick={onAddUsers}
                className="flex-1 py-3 bg-[#b5172c]/10 hover:bg-[#b5172c] text-[#b5172c] hover:text-white border border-[#b5172c]/30 text-[10px] font-black uppercase tracking-widest transition-all flex justify-center items-center gap-2"
              >
                <UserPlus className="w-4 h-4" /> Authorize More
              </button>

              {activeShares.length > 0 && (
                <button 
                  onClick={handleRevokeAll}
                  className="flex-1 py-3 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white border border-red-500/30 text-[10px] font-black uppercase tracking-widest transition-all flex justify-center items-center gap-2"
                >
                  <Trash2 className="w-4 h-4" /> Revoke All
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ManageShareModal;