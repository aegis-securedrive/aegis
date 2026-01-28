export const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export const getHeaders = () => ({
  "Content-Type": "application/json"
});

export async function authFetch(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    credentials: "include",
    headers: { ...getHeaders(), ...options.headers },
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