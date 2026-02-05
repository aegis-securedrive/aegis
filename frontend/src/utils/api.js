export const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export const getHeaders = () => ({
  "Content-Type": "application/json"
});

export async function authFetch(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    credentials: "include",
    headers: { ...getHeaders(), ...options.headers },
    cache: "no-store",
  });
  return res;
}

export async function getFoldersMe() {
  const res = await authFetch(`${API_BASE_URL}/folders/me`);
  if (!res.ok) throw new Error("Failed to fetch folders");
  return res.json();
}

export async function getFolderFiles(folderId) {
  const res = await authFetch(`${API_BASE_URL}/folders/${folderId}/files`);
  if (!res.ok) throw new Error("Failed to fetch folder files");
  return res.json();
}

export async function uploadInit(payload) {
  const res = await authFetch(`${API_BASE_URL}/files/upload`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(e.detail || "Upload init failed");
  }
  return res.json();
}

export async function uploadComplete(payload) {
  const res = await authFetch(`${API_BASE_URL}/files/complete`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(e.detail || "Upload complete failed");
  }
  return res.json();
}

export async function downloadMeta(folderFileId) {
  const res = await authFetch(`${API_BASE_URL}/files/download/${folderFileId}`);
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(e.detail || "Download failed");
  }
  return res.json();
}

export async function renameFile(folderFileId, newName) {
  const res = await authFetch(`${API_BASE_URL}/files/folder_files/${folderFileId}/rename`, {
    method: "PATCH",
    body: JSON.stringify({ new_name: newName })
  });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(e.detail || "Rename failed");
  }
  return res.json();
}

export async function deleteFile(folderFileId) {
  const res = await authFetch(`${API_BASE_URL}/files/folder_files/${folderFileId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(e.detail || "Delete failed");
  }
  return res.json();
}

export async function moveFile(folderFileId, targetFolderId, newEncryptedKey) {
  const res = await authFetch(`${API_BASE_URL}/files/folder_files/${folderFileId}/move`, {
    method: "PATCH",
    body: JSON.stringify({
      target_folder_id: targetFolderId,
      encrypted_file_key: newEncryptedKey
    })
  });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(e.detail || "Move failed");
  }
  return res.json();
}

export async function createFolder(payload) {
  const res = await authFetch(`${API_BASE_URL}/folders/`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(e.detail || "Folder creation Failed");
  }
  return res.json();
}

export async function renameFolder(folderId, newName) {
  const res = await authFetch(`${API_BASE_URL}/folders/${folderId}/rename`, {
    method: "PATCH",
    body: JSON.stringify({ new_name: newName })
  });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(e.detail || "Rename failed");
  }
  return res.json();
}

export async function deleteFolder(folderId) {
  const res = await authFetch(`${API_BASE_URL}/folders/${folderId}`, {
    method: "DELETE",
    cache: "no-store",
  });
  if (res.status === 204) return true;
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(e.detail || "Delete failed");
  }
  return res.json();
}

export async function moveFolder(folderId, targetParentFolderId) {
  const res = await authFetch(`${API_BASE_URL}/folders/${folderId}/move`, {
    method: "PATCH",
    body: JSON.stringify({ target_parent_folder_id: targetParentFolderId })
  });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(e.detail || "Move failed");
  }
  return res.json();
}
