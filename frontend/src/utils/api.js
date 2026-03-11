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
  const res = await authFetch(`${API_BASE_URL}/folders/all`);
  if (!res.ok) throw new Error("Failed to fetch folders");
  return res.json();
}

export async function getFolderContents(folderId) {
  const res = await authFetch(`${API_BASE_URL}/folders/${folderId}`);
  if (!res.ok) throw new Error("Failed to fetch folder contents");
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
  const res = await authFetch(`${API_BASE_URL}/files/${folderFileId}/rename`, {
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
  const res = await authFetch(`${API_BASE_URL}/files/${folderFileId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(e.detail || "Delete failed");
  }
  return res.json();
}

export async function moveFile(folderFileId, targetFolderId, newEncryptedKey) {
  const res = await authFetch(`${API_BASE_URL}/files/${folderFileId}/move`, {
    method: "PATCH",
    body: JSON.stringify({
      target_folder_id: targetFolderId,
      new_encrypted_file_key: newEncryptedKey
    })
  });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    const message = typeof e.detail === 'string' ? e.detail : JSON.stringify(e.detail);
    throw new Error(message || "Move failed");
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


/**
 * Updates a file to be public and stores the link-secret hash.
 */
export async function makeFilePublic(folderFileId, hash) {
  const res = await authFetch(`${API_BASE_URL}/share/make-file-public`, {
    method: "POST",
    body: JSON.stringify({
      folder_file_id: folderFileId,
      hash: hash
    }),
  });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(e.detail || "Failed to make file public");
  }
  return res.json();
}

/**
 * Reverts a public file back to private.
 */
export async function makeFilePrivate(folderFileId) {
  const res = await authFetch(`${API_BASE_URL}/share/make-file-private`, {
    method: "POST",
    body: JSON.stringify({
      folder_file_id: folderFileId,
      hash: null // Hash is wiped on the backend for private files
    }),
  });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(e.detail || "Failed to make file private");
  }
  return res.json();
}

export async function getSharingOverview() {
  const res = await authFetch(`${API_BASE_URL}/share/me`);
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(e.detail || "Failed to fetch sharing overview");
  }
  return res.json()
}


export async function getPublicFileData(folderFileId) {
  const res = await authFetch(`${API_BASE_URL}/share/public/download/${folderFileId}`);
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(error.detail || "Access denied or link expired.");
  }
  return res.json();
}

// utils/api.js

export async function initiatePrivateShare(folderFileId, emails) {
  const res = await authFetch(`${API_BASE_URL}/share/private/start`, {
    method: 'POST',
    body: JSON.stringify({ folder_file_id: folderFileId, emails }),
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(error.detail || "Failed to initiate share.");
  }
  return res.json();
}

export async function confirmPrivateShare(payload) {
  const res = await authFetch(`${API_BASE_URL}/share/private/confirm`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(error.detail || "Failed to confirm share.");
  }
  return res.json();
}

export async function getPrivateShareDownload(fileId) {
  // Assuming you have an endpoint that returns the S3 url and the wrapped_key for the receiver
  const res = await authFetch(`${API_BASE_URL}/share/private/download/${fileId}`);
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(error.detail || "Access denied or link expired.");
  }
  return res.json();
}

export async function getFileShares(fileId) {
  const res = await authFetch(`${API_BASE_URL}/share/private/manage/${fileId}`);
  if (!res.ok) throw new Error("Failed to load share data");
  return res.json();
}

export async function revokeSingleShare(shareId) {
  const res = await authFetch(`${API_BASE_URL}/share/private/revoke/${shareId}`, { method: 'DELETE' });
  if (!res.ok) throw new Error("Failed to revoke share");
  return res.json();
}

export async function revokeAllShares(fileId) {
  const res = await authFetch(`${API_BASE_URL}/share/private/revoke-all/${fileId}`, { method: 'DELETE' });
  if (!res.ok) throw new Error("Failed to revoke shares");
  return res.json();
}


// Assuming API_BASE_URL and authFetch are imported at the top

export async function getFolderTree(folderId) {
  const res = await authFetch(`${API_BASE_URL}/share/${folderId}/tree`);
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(error.detail || "Failed to fetch folder tree.");
  }
  return res.json();
}

export async function makeFolderPublic(folderId, payload) {
  const res = await authFetch(`${API_BASE_URL}/share/${folderId}/make-folder-public`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(error.detail || "Failed to secure and share folder.");
  }
  return res.json();
}

export async function makeFolderPrivate(folderId) {
  const res = await authFetch(`${API_BASE_URL}/share/${folderId}/make-folder-private`, {
    method: 'PUT'
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(error.detail || "Failed to revoke folder access.");
  }
  return res.json();
}

// In api.js
export async function getPublicFolderContents(folderId) {
  const res = await fetch(`${API_BASE_URL}/share/public/folders/${folderId}`);
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(error.detail || "Failed to load shared folder.");
  }
  return res.json();
}

export async function initiatePrivateFolderShare(folderId, emails) {
  const res = await authFetch(`${API_BASE_URL}/share/private/folder/start`, {
    method: 'POST',
    body: JSON.stringify({ folder_id: folderId, emails })
  });
  if (!res.ok) throw new Error("Failed to start folder share");
  return res.json();
}

export async function confirmPrivateFolderShare(payload) {
  const res = await authFetch(`${API_BASE_URL}/share/private/folder/confirm`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error("Failed to confirm folder share");
  return res.json();
}

// --- FOLDER SHARE MANAGEMENT ---
export async function getFolderShares(folderId) {
  const res = await authFetch(`${API_BASE_URL}/share/private/folder/${folderId}/manage`);
  if (!res.ok) throw new Error("Failed to fetch folder shares");
  const data = await res.json();
  return data.shares;
}

export async function revokeSingleFolderShare(shareId) {
  const res = await authFetch(`${API_BASE_URL}/share/private/folder/revoke/${shareId}`, { method: 'DELETE' });
  if (!res.ok) throw new Error("Failed to revoke folder share");
  return res.json();
}

export async function revokeAllFolderShares(folderId) {
  const res = await authFetch(`${API_BASE_URL}/share/private/folder/${folderId}/revoke-all`, { method: 'DELETE' });
  if (!res.ok) throw new Error("Failed to revoke all folder shares");
  return res.json();
}