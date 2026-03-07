import React from 'react';
import { Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Download, ExternalLink, Share2, Folder, FileText } from 'lucide-react';

const SharedVault = ({ sharedData, onRevokePublic, onRevokeAllPrivate, onManageClick, onPrivateDownload, downloadingId }) => {
  const navigate = useNavigate();

  return (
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
              <div key={item.id} className="grid grid-cols-12 items-center px-4 md:px-6 py-4 bg-[#1A1A1A]/60 border border-[#333333] hover:border-[#b5172c]/40 transition-all group">
                
                {/* Mobile: 8 cols, Desktop: 6 cols */}
                <div className="col-span-8 md:col-span-6 flex items-center gap-3 md:gap-4 min-w-0">
                  {item.type === 'folder' ? <Folder className="text-yellow-500 w-4 h-4 shrink-0" /> : <FileText className="text-[#757780] w-4 h-4 shrink-0" />}
                  <div className="flex flex-col min-w-0 w-full">
                    <span className="text-xs font-black text-white uppercase tracking-wider truncate block">{item.name}</span>
                    <span className="text-[9px] text-[#b5172c] font-black uppercase tracking-widest truncate block">Operator: {item.owner_username}</span>
                    {/* Mobile Only Date */}
                    <span className="md:hidden text-[9px] font-bold text-[#505258] uppercase tracking-widest mt-1">
                      {new Date(item.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                {/* Desktop Only Date */}
                <div className="hidden md:block col-span-3 text-[10px] font-bold text-[#505258] uppercase tracking-widest">
                  {new Date(item.created_at).toLocaleDateString()}
                </div>

                {/* Mobile: 4 cols, Desktop: 3 cols */}
                <div className="col-span-4 md:col-span-3 flex justify-end gap-2 relative">
                  {/* ---> THE FIX IS RIGHT HERE <--- */}
                  <button 
                    onClick={() => item.type === 'folder' 
                      ? navigate(`/dashboard/shared-folder/${item.id}`, { state: { shareObj: item } }) 
                      : onPrivateDownload(item.id)
                    } 
                    disabled={downloadingId === item.id}
                    className="px-3 md:px-4 py-1.5 border border-[#333333] hover:border-[#b5172c] text-[#757780] hover:text-[#b5172c] text-[9px] font-black uppercase tracking-widest transition-all disabled:opacity-50 flex items-center gap-2 shrink-0"
                  >
                    {downloadingId === item.id ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      item.type === 'folder' ? 'Open' : 'Download'
                    )}
                  </button>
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
              <div key={item.id} className="grid grid-cols-12 items-center px-4 md:px-6 py-4 bg-[#1A1A1A]/60 border border-[#333333] hover:border-[#b5172c]/40 transition-all group">
                
                <div className="col-span-8 md:col-span-6 flex items-center gap-3 md:gap-4 min-w-0">
                  {item.type === 'folder' ? <Folder className="text-yellow-500 w-4 h-4 shrink-0" /> : <FileText className="text-blue-400 w-4 h-4 shrink-0" />}
                  <div className="flex flex-col min-w-0 w-full">
                    <span className="text-xs font-black text-white uppercase tracking-wider truncate block">{item.name}</span>
                    {/* Mobile Only Date */}
                    <span className="md:hidden text-[9px] font-bold text-[#505258] uppercase tracking-widest mt-1">
                      {new Date(item.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <div className="hidden md:block col-span-3 text-[10px] font-bold text-[#505258] uppercase tracking-widest">
                  {new Date(item.created_at).toLocaleDateString()}
                </div>

                <div className="col-span-4 md:col-span-3 flex justify-end">
                  <button onClick={() => onRevokePublic(item)} className="px-3 md:px-4 py-1.5 border border-[#333333] hover:border-red-500 text-red-500 text-[9px] font-black uppercase tracking-widest transition-all shrink-0">
                    Revoke
                  </button>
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
              <div key={item.id} className="grid grid-cols-12 items-center px-4 md:px-6 py-4 bg-[#1A1A1A]/60 border border-[#333333] hover:border-[#b5172c]/40 transition-all group">
                
                <div className="col-span-7 md:col-span-6 flex items-center gap-3 md:gap-4 min-w-0">
                  {item.type === 'folder' ? <Folder className="text-yellow-500 w-4 h-4 shrink-0" /> : <FileText className="text-[#757780] w-4 h-4 shrink-0" />}
                  <div className="flex flex-col min-w-0 w-full">
                    <span className="text-xs font-black text-white uppercase tracking-wider truncate block">{item.name}</span>
                    <span className="text-[9px] text-green-500 font-black uppercase tracking-widest truncate block">Recipient: {item.owner_username}</span>
                    {/* Mobile Only Date */}
                    <span className="md:hidden text-[9px] font-bold text-[#505258] uppercase tracking-widest mt-1">
                      {new Date(item.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <div className="hidden md:block col-span-3 text-[10px] font-bold text-[#505258] uppercase tracking-widest">
                  {new Date(item.created_at).toLocaleDateString()}
                </div>

                <div className="col-span-5 md:col-span-3 flex justify-end gap-1.5 md:gap-2 relative">
                  <button 
                    onClick={() => onManageClick(item)} 
                    className="px-2 md:px-4 py-1.5 border border-[#333333] hover:border-blue-500 text-[#757780] hover:text-blue-500 text-[9px] font-black uppercase tracking-widest transition-all shrink-0"
                  >
                    Edit
                  </button>
                  {/* ---> FIX: Pass 'item' object instead of just 'item.id' <--- */}
                  <button 
                    onClick={() => onRevokeAllPrivate(item)} 
                    className="px-2 md:px-4 py-1.5 border border-[#333333] hover:border-red-500 text-[#757780] hover:text-red-500 text-[9px] font-black uppercase tracking-widest transition-all shrink-0"
                  >
                    Revoke All
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default SharedVault;