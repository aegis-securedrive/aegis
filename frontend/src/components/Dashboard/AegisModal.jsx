import React, { useState, useEffect } from 'react';
import { X, Info, Terminal, Folder, ChevronRight, ChevronLeft } from 'lucide-react';

const AegisModal = ({
    isOpen,
    onClose,
    title,
    message,
    type = 'confirm',
    inputValue = '',
    onConfirm = () => { },
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    icon: Icon = Info,
    folders = [],
    initialSelectedId = null,
    details = []
}) => {
    const [value, setValue] = useState(inputValue);
    const [currentPath, setCurrentPath] = useState([{ id: null, name: 'Root' }]);
    const [selectedFolderId, setSelectedFolderId] = useState(initialSelectedId);

    useEffect(() => {
        if (isOpen) {
            setValue(inputValue);
            setSelectedFolderId(initialSelectedId);
            setCurrentPath([{ id: null, name: 'Root' }]);
        }
    }, [isOpen, inputValue, initialSelectedId]);

    if (!isOpen) return null;

    const currentFolderId = currentPath[currentPath.length - 1].id;
    const currentChildren = folders.filter(f => f.parent_id === currentFolderId || (currentFolderId === null && f.parent_id === undefined));

    const handleConfirm = () => {
        if (type === 'folderSelect') {
            onConfirm(selectedFolderId || currentFolderId);
        } else {
            onConfirm(type === 'input' ? value : true);
        }
        onClose();
    };

    const navigateTo = (folder) => {
        const id = folder.folder_id || folder.id;
        if (currentPath.some(p => p.id === id)) {
            const index = currentPath.findIndex(p => p.id === id);
            setCurrentPath(currentPath.slice(0, index + 1));
        } else {
            setCurrentPath([...currentPath, { id, name: folder.name }]);
        }
        setSelectedFolderId(id);
    };

    const navigateBack = () => {
        if (currentPath.length > 1) {
            setCurrentPath(currentPath.slice(0, -1));
            setSelectedFolderId(currentPath[currentPath.length - 2].id);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity duration-300"
                onClick={onClose}
            />

            {/* Modal Container */}
            <div className="relative w-full max-w-md bg-[#1a1a1a] border border-[#333333] shadow-[0_0_50px_rgba(0,0,0,0.5)] transform transition-all duration-300 scale-100 opacity-100 overflow-hidden">

                {/* Decoration Bar */}
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#b5172c] via-[#710f1c] to-[#b5172c]" />

                {/* Content */}
                <div className="p-6 md:p-8">
                    <div className="flex items-start gap-4 mb-6">
                        <div className="p-3 bg-[#b5172c]/10 border border-[#b5172c]/30 rounded-full shrink-0">
                            <Icon className="w-6 h-6 text-[#b5172c]" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <h3 className="text-lg font-black text-white uppercase tracking-[0.2em] mb-2 truncate">
                                {title}
                            </h3>
                            <p className="text-xs font-bold text-[#757780] leading-relaxed tracking-wider">
                                {message}
                            </p>
                        </div>
                        <button
                            onClick={onClose}
                            className="text-[#757780] hover:text-white transition-colors p-1"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {type === 'input' && (
                        <div className="mb-8 relative group">
                            <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                                <Terminal className="w-4 h-4 text-[#505258] group-focus-within:text-[#b5172c] transition-colors" />
                            </div>
                            <input
                                autoFocus
                                type="text"
                                value={value}
                                onChange={(e) => setValue(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleConfirm()}
                                className="w-full bg-[#0d0d0d] border border-[#333333] focus:border-[#b5172c] text-white text-sm font-bold p-3 pl-10 outline-none transition-all tracking-widest placeholder:text-[#333333]"
                                placeholder="ENTER VALUE..."
                            />
                            <div className="absolute bottom-0 left-0 h-[1px] w-0 bg-[#b5172c] group-focus-within:w-full transition-all duration-500" />
                        </div>
                    )}

                    {type === 'folderSelect' && (
                        <div className="mb-8 flex flex-col bg-[#0d0d0d] border border-[#333333] overflow-hidden">
                            {/* Breadcrumbs */}
                            <div className="flex items-center gap-2 px-4 py-3 bg-[#1A1A1A] border-b border-[#333333] overflow-x-auto custom-scrollbar whitespace-nowrap">
                                {currentPath.map((p, i) => (
                                    <React.Fragment key={p.id || 'root'}>
                                        <button
                                            onClick={() => setCurrentPath(currentPath.slice(0, i + 1))}
                                            className={`text-[9px] font-black uppercase tracking-widest hover:text-white transition-colors ${i === currentPath.length - 1 ? 'text-[#b5172c]' : 'text-[#757780]'}`}
                                        >
                                            {p.name}
                                        </button>
                                        {i < currentPath.length - 1 && <ChevronRight className="w-3 h-3 text-[#333333] shrink-0" />}
                                    </React.Fragment>
                                ))}
                            </div>

                            {/* Folder List */}
                            <div className="max-h-60 overflow-y-auto p-1 custom-scrollbar min-h-[150px]">
                                {currentPath.length > 1 && (
                                    <div
                                        className="flex items-center gap-3 py-2.5 px-3 cursor-pointer hover:bg-white/5 transition-all text-[#757780] group"
                                        onClick={navigateBack}
                                    >
                                        <ChevronLeft className="w-4 h-4 group-hover:text-white transition-colors" />
                                        <span className="text-[10px] font-black uppercase tracking-widest group-hover:text-white transition-colors">Go Back</span>
                                    </div>
                                )}

                                {currentChildren.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-12 px-4 opacity-30">
                                        <Folder className="w-8 h-8 mb-2" />
                                        <p className="text-[10px] font-black text-center uppercase tracking-[0.2em]">Empty Directory</p>
                                    </div>
                                ) : (
                                    currentChildren.map(folder => {
                                        const id = folder.folder_id || folder.id;
                                        const isSelected = selectedFolderId === id;
                                        return (
                                            <div
                                                key={id}
                                                className={`group flex items-center justify-between py-3 px-4 cursor-pointer transition-all border border-transparent ${isSelected ? 'bg-[#b5172c]/10 border-[#b5172c]/30' : 'hover:bg-white/5'}`}
                                                onClick={() => setSelectedFolderId(id)}
                                                onDoubleClick={() => navigateTo(folder)}
                                            >
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <Folder className={`w-4 h-4 shrink-0 transition-colors ${isSelected ? 'text-[#b5172c]' : 'text-[#505258] group-hover:text-[#757780]'}`} />
                                                    <span className={`text-[11px] font-black uppercase tracking-widest truncate ${isSelected ? 'text-white' : 'text-[#A0A0A0] group-hover:text-white'}`}>
                                                        {folder.name}
                                                    </span>
                                                </div>
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); navigateTo(folder); }}
                                                    className="p-1 text-[#333333] hover:text-white transition-colors"
                                                >
                                                    <ChevronRight className="w-4 h-4" />
                                                </button>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>
                    )}

                    {type === 'details' && (
                        <div className="mb-8 grid grid-cols-1 gap-px bg-[#333333] border border-[#333333]">
                            {details.map((detail, i) => (
                                <div key={i} className="bg-[#1A1A1A] px-4 py-3 flex justify-between items-center gap-4">
                                    <span className="text-[9px] font-black text-[#505258] uppercase tracking-[0.2em] shrink-0">
                                        {detail.label}
                                    </span>
                                    <span className="text-[10px] font-bold text-white tracking-widest truncate text-right">
                                        {detail.value}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Actions */}
                    <div className="flex flex-col md:flex-row gap-3">
                        {type !== 'details' && (
                            <button
                                onClick={onClose}
                                className="flex-1 py-3 px-6 border border-[#333333] hover:border-[#757780] text-[#757780] hover:text-white text-[10px] font-black uppercase tracking-[0.3em] transition-all"
                            >
                                {cancelText}
                            </button>
                        )}
                        <button
                            onClick={handleConfirm}
                            className="flex-1 py-3 px-6 bg-[#b5172c] hover:bg-[#d91b34] text-white text-[10px] font-black uppercase tracking-[0.3em] transition-all shadow-[0_0_20px_rgba(181,23,44,0.3)]"
                        >
                            {confirmText}
                        </button>
                    </div>
                </div>
            </div>
        </div >
    );
};

export default AegisModal;
