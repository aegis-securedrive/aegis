import React, { useState, useEffect } from 'react';
import { X, ShieldCheck, Loader2, Mail } from 'lucide-react';
import { shareFilePrivately } from '../../utils/shareTransfer';
import { shareFolderPrivately } from '../../utils/shareTransfer'; // Adjust path if needed!

const PrivateShareModal = ({ isOpen, onClose, itemObj, masterKey, encryptedFolderKey }) => {
  const [emailInput, setEmailInput] = useState('');
  const [emails, setEmails] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const isFolder = itemObj?.type === 'folder';

  // Reset state when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setEmailInput('');
      setEmails([]);
      setError('');
      setSuccess('');
    }
  }, [isOpen]);

  const handleAddEmail = (e) => {
    e.preventDefault();
    if (!emailInput.trim()) return;
    
    // Simple email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailInput.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    if (!emails.includes(emailInput.trim())) {
      setEmails([...emails, emailInput.trim()]);
    }
    setEmailInput('');
    setError('');
  };

  const handleRemoveEmail = (emailToRemove) => {
    setEmails(emails.filter(e => e !== emailToRemove));
  };

  const handleShare = async () => {
    if (emails.length === 0) {
      setError("Please add at least one recipient email.");
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      let result;
      if (isFolder) {
        // Run Folder Crypto Flow
        const folderId = itemObj.folder_id || itemObj.id;
        result = await shareFolderPrivately(folderId, emails, masterKey);
      } else {
        // Run File Crypto Flow (We mock a folder object with the encrypted key to satisfy the function signature)
        result = await shareFilePrivately(itemObj, { encrypted_folder_key: encryptedFolderKey }, emails, masterKey);
      }

      if (result.sharedCount > 0) {
        setSuccess(`Successfully authorized ${result.sharedCount} user(s).`);
        if (result.not_found?.length > 0) {
          setError(`Could not find Aegis accounts for: ${result.not_found.join(', ')}`);
        } else {
          setTimeout(() => onClose(), 2000); // Auto-close on complete success
        }
      } else {
        setError(`No valid Aegis accounts found for the provided emails.`);
      }
    } catch (err) {
      setError(err.message || "Failed to complete private share.");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !itemObj) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#1A1A1A] border border-[#333333] w-full max-w-md p-8 relative shadow-2xl">
        <div className="absolute top-0 left-0 w-full h-1 bg-[#b5172c]" />
        
        <button onClick={onClose} className="absolute top-4 right-4 text-[#757780] hover:text-white">
          <X className="w-5 h-5" />
        </button>

        <h3 className="text-white font-black uppercase tracking-[0.2em] text-sm mb-2 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#b5172c]" /> Private Share
        </h3>
        
        <p className="text-[#A0A0A0] text-[10px] uppercase font-bold tracking-widest mb-6 border-b border-[#333] pb-4">
          Authorizing Access For: <span className="text-white">{itemObj.name}</span>
        </p>

        {error && <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 text-red-500 text-[10px] font-bold uppercase">{error}</div>}
        {success && <div className="mb-4 p-3 bg-green-500/10 border border-green-500/30 text-green-500 text-[10px] font-bold uppercase">{success}</div>}

        <div className="space-y-4">
          <form onSubmit={handleAddEmail} className="flex gap-2">
            <div className="relative flex-1">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#757780]" />
              <input 
                type="email" 
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="Enter recipient email" 
                className="w-full bg-[#0a0a0a] border border-[#333] text-white text-xs px-10 py-3 focus:outline-none focus:border-[#b5172c] transition-colors"
              />
            </div>
            <button type="submit" className="px-4 bg-[#333] hover:bg-[#b5172c] text-white text-[10px] font-black uppercase tracking-widest transition-colors">
              Add
            </button>
          </form>

          {/* Email Chips */}
          <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
            {emails.map(email => (
              <div key={email} className="flex items-center gap-2 bg-[#0a0a0a] border border-[#333] pl-3 pr-1 py-1">
                <span className="text-xs text-[#A0A0A0] font-mono">{email}</span>
                <button onClick={() => handleRemoveEmail(email)} className="p-1 hover:text-red-500 text-[#757780] transition-colors">
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          <button 
            onClick={handleShare}
            disabled={loading || emails.length === 0}
            className="w-full py-4 mt-4 bg-[#b5172c] hover:bg-[#8B1222] disabled:opacity-50 text-white text-[11px] font-black uppercase tracking-[0.2em] transition-all flex justify-center items-center gap-3"
          >
            {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Authorizing...</> : 'Confirm Access'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default PrivateShareModal;