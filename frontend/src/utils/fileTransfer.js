import {
  hashFile,
  hashBuffer,
  encryptFile,
  decryptFile,
  encryptKeyWithFolderKey,
  decryptKeyWithFolderKey,
  decryptFolderKey,
} from "./file_crypto";
import { uploadInit, uploadComplete, downloadMeta } from "./api";

/**
 * Run the full upload flow: hash → encrypt → init → [multipart upload] → complete.
 * @param {File} file
 * @param {{ folderId: string, encryptedFolderKey: string }} folder
 * @param {string} masterKey - forge binary string
 */
export async function uploadFile(file, folder, masterKey) {
  const FolK = decryptFolderKey(folder.encryptedFolderKey, masterKey);
  const F = await hashFile(file);
  const EFile = await encryptFile(file, F);
  const G = await hashBuffer(EFile);
  const EFK = await encryptKeyWithFolderKey(F, FolK);
  const payload = {
    file_name: file.name,
    file_size: file.size,
    folder_id: folder.folderId,
    content_hash: G,
    encrypted_file_key: JSON.stringify(EFK),
  };

  const initRes = await uploadInit(payload);

  if (initRes.exists) {
    return { folder_file_id: initRes.folder_file_id, file_id: initRes.file_id };
  }

  const { part_size, number_of_parts, presigned_urls, s3_key, upload_id, folder_file_id, file_id } =
    initRes;

  const parts = [];
  for (let i = 0; i < number_of_parts; i++) {
    const start = i * part_size;
    const end = Math.min(start + part_size, EFile.size);
    const chunk = EFile.slice(start, end);
    const url = presigned_urls[i].url;
    const partNumber = i + 1;

    const putRes = await fetch(url, {
      method: "PUT",
      body: chunk
      // headers: { "Content-Type": "application/octet-stream" },
    });
    if (!putRes.ok) throw new Error(`Upload part ${partNumber} failed`);
    const etag = putRes.headers.get("ETag") || putRes.headers.get("etag");
    if (!etag) throw new Error(`No ETag from part ${partNumber}`);
    const etagVal = etag.trim().replace(/^"|"$/g, "");
    parts.push({ PartNumber: partNumber, ETag: etagVal });
  }

  await uploadComplete({
    upload_id,
    s3_key,
    folder_file_id,
    file_id,
    content_hash: G,
    parts,
  });

  return { folder_file_id, file_id };
}

/**
 * Run the full download flow: meta → decrypt EFolK → FolK → decrypt EFK → F → fetch → decrypt → save.
 * @param {string} folderFileId
 * @param {string} masterKey - forge binary string
 */
export async function downloadFile(folderFileId, masterKey) {
  const meta = await downloadMeta(folderFileId);
  if (!meta.encrypted_folder_key) {
    throw new Error("Download not available for this file (missing folder key).");
  }

  const FolK = decryptFolderKey(meta.encrypted_folder_key, masterKey);
  const F = await decryptKeyWithFolderKey(meta.encrypted_file_key, FolK);
  const res = await fetch(meta.download_url);
  if (!res.ok) throw new Error("Failed to fetch file from storage");
  const encryptedBlob = await res.blob();
  const decrypted = await decryptFile(encryptedBlob, F);

  const a = document.createElement("a");
  a.href = URL.createObjectURL(decrypted);
  a.download = meta.file_name;
  a.click();
  URL.revokeObjectURL(a.href);
}
