import { useNavigate } from 'react-router-dom';
import { FolderPlus } from 'lucide-react';

const Header = ({ currentVault, folderList, onCreateFolder, onUploadClick, fileInputRef, onFileChange, uploading, masterKey, rootFolder }) => {
  const navigate = useNavigate();

  const renderBreadcrumbs = () => {
    if (currentVault === 'root') return null;
    if (currentVault === 'shared') {
      return (
        <>
          <span className="mx-2 text-[#333333]">/</span>
          <span className="text-white">Shared Resources</span>
        </>
      );
    }

    const crumbs = [];
    let curr = folderList.find(f => f.folder_id === currentVault);
    while (curr && curr.parent_id) {
      crumbs.unshift(curr);
      curr = folderList.find(f => f.folder_id === curr.parent_id);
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
  };

  return (
    <header className="h-20 border-b border-[#757780]/30 flex items-center justify-between px-10 shrink-0">
      <div className="flex items-center gap-2">
        <nav className="flex items-center text-sm font-black uppercase tracking-widest text-[#757780]">
          <button
            onClick={() => navigate('/dashboard/root')}
            className={`hover:text-white transition-colors ${currentVault === 'root' ? 'text-white' : ''}`}
          >
            Root
          </button>
          {renderBreadcrumbs()}
        </nav>
      </div>

      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
          <span className="text-[10px] font-black text-[#A0A0A0] uppercase tracking-widest">RSA-4096 Secure</span>
        </div>

        <button onClick={onCreateFolder} className="group p-3 border border-[#333333] rounded-sm hover:border-[#b5172c] transition-all">
          <FolderPlus className="w-5 h-5 text-[#757780] group-hover:text-[#b5172c]" />
        </button>

        <input ref={fileInputRef} type="file" className="hidden" onChange={onFileChange} />

        <button
          onClick={onUploadClick}
          disabled={!masterKey || !rootFolder || uploading}
          className="px-8 py-3 bg-[#b5172c] hover:bg-[#8B1222] disabled:opacity-50 text-white border-b-4 border-[#710f1c] text-[11px] font-black uppercase tracking-[0.2em] transition-all active:translate-y-1"
        >
          {uploading ? 'UPLOADING…' : 'Upload Resource'}
        </button>
      </div>
    </header>
  );
};

export default Header;