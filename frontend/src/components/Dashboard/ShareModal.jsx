import React from 'react';
import { ShieldCheck, Copy, X } from 'lucide-react';

const ShareModal = ({ shareModel, setShareModel }) => {
  if (!shareModel.open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#1A1A1A] border border-[#b5172c]/40 w-full max-w-xl p-8 relative">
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
          CAUTION: This URL contains a unique decryption fragment (#). Anyone with this link can view the resource.
        </div>
      </div>
    </div>
  );
};

export default ShareModal;