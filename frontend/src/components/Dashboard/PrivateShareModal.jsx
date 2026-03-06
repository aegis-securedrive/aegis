// src/components/Dashboard/PrivateShareModal.jsx
import React, { useState } from 'react';
import { X, ShieldCheck, Users, Loader2, AlertCircle, Plus, Minus } from 'lucide-react';
import { shareFilePrivately } from '../../utils/shareTransfer';

const PrivateShareModal = ({ isOpen, onClose, fileObj, masterKey, encryptedFolderKey }) => {
  const [emails, setEmails] = useState(['']); // Start with one empty input row
  const [status, setStatus] = useState('idle'); // idle | processing | success
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  if (!isOpen || !fileObj) return null;

  // --- Input Handlers ---
  const handleEmailChange = (index, value) => {
    const newEmails = [...emails];
    newEmails[index] = value;
    setEmails(newEmails);
  };

  const addEmailRow = () => setEmails([...emails, '']);
  const removeEmailRow = (index) => setEmails(emails.filter((_, i) => i !== index));

  // --- Share Logic ---
  const handleShare = async () => {
    setError('');
    setResult(null);
    const folderObj = { encrypted_folder_key: encryptedFolderKey };

    // Extract valid emails from the array state
    const validEmails = emails
      .map(e => e.trim())
      .filter(e => e.length > 0 && e.includes('@'));

    if (validEmails.length === 0) {
      setError("Please enter at least one valid email address.");
      return;
    }

    setStatus('processing');

    try {
      const shareResult = await shareFilePrivately(fileObj, folderObj, validEmails, masterKey);
      setResult(shareResult);
      setStatus('success');
      if (shareResult.sharedCount > 0) {
        setEmails(['']); // Clear all rows on success
      }
    } catch (err) {
      setError(err.message || "An error occurred during the cryptographic transfer.");
      setStatus('idle');
    }
  };

  const handleClose = () => {
    setStatus('idle');
    setEmails(['']); // Reset to single empty row
    setError('');
    setResult(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#1A1A1A] border border-[#333333] w-full max-w-lg p-8 relative shadow-2xl">
        <div className="absolute top-0 left-0 w-full h-1 bg-[#b5172c]" />
        
        <button onClick={handleClose} disabled={status === 'processing'} className="absolute top-4 right-4 text-[#757780] hover:text-white disabled:opacity-50">
          <X className="w-5 h-5" />
        </button>

        <h3 className="text-white font-black uppercase tracking-[0.2em] text-sm mb-2 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#b5172c]" /> Private Authorization
        </h3>
        <p className="text-[#A0A0A0] text-[10px] uppercase font-bold tracking-widest mb-6 border-b border-[#333] pb-4">
          Resource: <span className="text-white">{fileObj.name}</span>
        </p>

        {status === 'success' ? (
          <div className="space-y-6">
            <div className="p-4 bg-green-500/10 border border-green-500/30 text-green-500 text-[10px] font-black uppercase tracking-widest">
              Successfully authorized access for {result.sharedCount} operator(s).
            </div>
            
            {result.not_found && result.not_found.length > 0 && (
              <div className="p-4 bg-yellow-500/10 border border-yellow-500/30">
                <p className="text-yellow-500 text-[10px] font-black uppercase tracking-widest mb-2 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" /> Unregistered Operators Excluded:
                </p>
                <ul className="list-disc pl-5 text-[#A0A0A0] text-xs font-mono">
                  {result.not_found.map(email => <li key={email}>{email}</li>)}
                </ul>
              </div>
            )}
            
            <button onClick={handleClose} className="w-full py-3 bg-[#333] hover:bg-[#444] text-white text-[10px] font-black uppercase tracking-widest transition-all">
              Acknowledge & Close
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block text-[#757780] text-[10px] font-black uppercase tracking-widest mb-2 flex items-center gap-2">
                <Users className="w-3.5 h-3.5" /> Target Operators
              </label>
              
              {/* Dynamic Input List */}
              <div className="max-h-48 overflow-y-auto space-y-2 pr-2">
                {emails.map((email, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => handleEmailChange(index, e.target.value)}
                      placeholder="operator@aegis.com"
                      className="flex-1 bg-black/50 border border-[#333] focus:border-[#b5172c] text-white text-xs font-mono p-3 outline-none transition-colors"
                      disabled={status === 'processing'}
                    />
                    {emails.length > 1 && (
                      <button 
                        onClick={() => removeEmailRow(index)}
                        className="p-3 bg-[#333] hover:bg-red-500/20 hover:text-red-500 text-[#757780] transition-colors"
                        disabled={status === 'processing'}
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Add Another Button */}
              <button 
                onClick={addEmailRow} 
                disabled={status === 'processing'}
                className="flex items-center gap-2 text-[#A0A0A0] hover:text-white text-[10px] font-bold uppercase tracking-widest transition-colors mt-3"
              >
                <Plus className="w-3.5 h-3.5" /> Add Another
              </button>
            </div>

            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-500 text-[10px] font-black uppercase tracking-widest mt-2">
                {error}
              </div>
            )}

            <button
              onClick={handleShare}
              disabled={status === 'processing'}
              className="w-full py-4 bg-[#b5172c] hover:bg-[#8B1222] disabled:opacity-50 text-white border-b-4 border-[#710f1c] text-[11px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-3 mt-4"
            >
              {status === 'processing' ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Encrypting Keys...</>
              ) : (
                <>Authorize Access</>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default PrivateShareModal;