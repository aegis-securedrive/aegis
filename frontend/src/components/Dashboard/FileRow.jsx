import { useNavigate } from 'react-router-dom';
import { FileText, Folder, Download, Share2, MoreVertical, Edit2, FolderInput, Info, Trash2, ExternalLink, ShieldCheck, Loader2 } from 'lucide-react';

const FileRow = ({ 
  f, formatFileSize, masterKey, 
  downloadingId, handleDownload, 
  activeMenu, setActiveMenu, 
  activeShareMenu, setActiveShareMenu, 
  handleMakePublic, handleRevokePublic, 
  onPrivateShareClick, // <--- Added this prop
  handleFolderAction, handleRename, handleDelete 
}) => {
  const navigate = useNavigate();
  const isFile = f.type !== 'folder';
  const id = f.folder_file_id || f.id;

  const handleDoubleClick = () => {
    if (!isFile) {
      navigate(`/dashboard/${f.folder_id}`);
    } else {
      handleDownload(id);
    }
  };

  return (
    <div className="grid grid-cols-12 items-center px-6 py-5 bg-[#1A1A1A]/40 border border-[#333333] hover:border-[#b5172c]/40 transition-all group relative" onDoubleClick={handleDoubleClick}>
      
      <div className="col-span-7 flex items-center gap-4">
        {!isFile ? (
          <Folder className="text-yellow-500 w-5 h-5 fill-yellow-500/20" />
        ) : (
          <FileText className={`w-5 h-5 transition-colors ${f.public ? 'text-blue-400' : 'text-[#757780] group-hover:text-[#b5172c]'}`} />
        )}

        <div className="flex flex-col cursor-pointer" onClick={handleDoubleClick}>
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
          onClick={() => handleDownload(id)}
          disabled={!masterKey || downloadingId !== null}
          className="text-[#757780] hover:text-[#b5172c] transition-colors disabled:opacity-50"
        >
          {downloadingId === id ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
        </button>

        {/* Share Menu */}
        <div className="relative">
          <button
            onClick={(e) => { e.stopPropagation(); setActiveShareMenu(activeShareMenu === f.id ? null : f.id); }}
            className={`transition-colors ${f.public ? 'text-blue-400' : 'text-[#757780] hover:text-[#b5172c]'}`}
          >
            <Share2 className="w-5 h-5" />
          </button>
          
          {activeShareMenu === f.id && (
            <>
              <div className="fixed inset-0 z-40" onClick={(e) => { e.stopPropagation(); setActiveShareMenu(null); }} />
              <div className="absolute right-0 mt-2 w-48 bg-[#1A1A1A] border border-[#333333] z-50 py-1 shadow-2xl">
                
                {/* PUBLIC SHARE */}
                <button 
                  onClick={(e) => { 
                    e.stopPropagation(); 
                    handleMakePublic(f); 
                    setActiveShareMenu(null); 
                  }} 
                  className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A0A0A0] hover:bg-[#b5172c]/10 hover:text-white transition-colors text-left"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Share with Anyone
                </button>

                {/* PRIVATE SHARE (NOW ACTIVE) */}
                <button 
                  onClick={(e) => { 
                    e.stopPropagation(); 
                    onPrivateShareClick(f); // Triggers the modal in Dashboard.jsx
                    setActiveShareMenu(null); 
                  }} 
                  className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A0A0A0] hover:bg-[#b5172c]/10 hover:text-white transition-colors text-left"
                >
                  <ShieldCheck className="w-3.5 h-3.5" /> Private Share
                </button>

                {f.public && (
                  <button 
                    onClick={(e) => { 
                      e.stopPropagation(); 
                      handleRevokePublic(id); 
                      setActiveShareMenu(null); 
                    }} 
                    className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-red-500 hover:bg-red-500/10 transition-colors text-left border-t border-[#333333]"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Revoke Access
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {/* Action Menu */}
        <div className="relative">
          <button
            onClick={(e) => { e.stopPropagation(); setActiveMenu(activeMenu === f.id ? null : f.id); }}
            className={`text-[#757780] hover:text-white transition-colors ${activeMenu === f.id ? 'text-white' : ''}`}
          >
            <MoreVertical className="w-5 h-5" />
          </button>

          {activeMenu === f.id && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setActiveMenu(null)} />
              <div className="absolute right-0 top-8 w-40 bg-[#1A1A1A] border border-[#333333] z-50 flex flex-col py-1 shadow-2xl">
                {!isFile ? (
                  <>
                    <button onClick={(e) => { e.stopPropagation(); handleFolderAction('rename', f); setActiveMenu(null); }} className="px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A0A0A0] hover:bg-[#b5172c]/10 hover:text-white transition-colors text-left flex items-center gap-3"><Edit2 className="w-3.5 h-3.5" /> Rename</button>
                    <button onClick={(e) => { e.stopPropagation(); handleFolderAction('move', f); setActiveMenu(null); }} className="px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A0A0A0] hover:bg-[#b5172c]/10 hover:text-white transition-colors text-left flex items-center gap-3"><FolderInput className="w-3.5 h-3.5" /> Move</button>
                    <button onClick={(e) => { e.stopPropagation(); handleFolderAction('delete', f); setActiveMenu(null); }} className="px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-red-500 hover:bg-red-500/10 transition-colors text-left border-t border-[#333333] flex items-center gap-3"><Trash2 className="w-3.5 h-3.5" /> Delete</button>
                  </>
                ) : (
                  <>
                    <button onClick={(e) => { e.stopPropagation(); handleFolderAction('moveFile', f); setActiveMenu(null); }} className="px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A0A0A0] hover:bg-[#b5172c]/10 hover:text-white transition-colors text-left flex items-center gap-3"><FolderInput className="w-3.5 h-3.5" /> Move</button>
                    <button onClick={(e) => { e.stopPropagation(); handleRename(id, f.name); setActiveMenu(null); }} className="px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A0A0A0] hover:bg-[#b5172c]/10 hover:text-white transition-colors text-left flex items-center gap-3"><Edit2 className="w-3.5 h-3.5" /> Rename</button>
                    <button className="px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A0A0A0] hover:bg-[#b5172c]/10 hover:text-white transition-colors text-left flex items-center gap-3"><Info className="w-3.5 h-3.5" /> Details</button>
                    <button onClick={(e) => { e.stopPropagation(); handleDelete(id); setActiveMenu(null); }} className="px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-red-500 hover:bg-red-500/10 transition-colors text-left border-t border-[#333333] flex items-center gap-3"><Trash2 className="w-3.5 h-3.5" /> Delete</button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default FileRow;