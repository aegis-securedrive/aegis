/**
 * Orchestrates high-level file operations including multipart uploads to S3
 * and end-to-end decrypted downloads.
 * * @module fileTransfer
 */
import {
  hashFile,
  hashBuffer,
  encryptFile,
  decryptFile,
  encryptKeyWithFolderKey,
  decryptKeyWithFolderKey,
} from "./file_crypto";
import { decryptFolderKey } from "./folder_crypto";
import { uploadInit, uploadComplete, downloadMeta } from "./api";

/**
 * Executes the full Zero-Knowledge upload flow.
 * * Steps:
 * 1. Decrypt parent Folder Key (FolK) using Master Key.
 * 2. Generate File Key (F) by hashing plaintext.
 * 3. Encrypt file with F.
 * 4. Hash encrypted file (G) for deduplication.
 * 5. Wrap File Key (F) with Folder Key (FolK) to create EFK.
 * 6. Initialize S3 Multipart upload via API.
 * 7. Upload chunks to S3 presigned URLs.
 * 8. Signal completion to backend.
 * * @async
 * @param {File} file - The raw browser File object.
 * @param {Object} folder - Metadata for the destination folder.
 * @param {string} folder.folderId - UUID of the target folder.
 * @param {string} folder.encryptedFolderKey - JSON/Base64 string of the folder's key.
 * @param {string} masterKey - The user's derived master key (forge binary string).
 * @returns {Promise<{folder_file_id: string, file_id: string}>} Resulting database IDs.
 * @throws {Error} If any part of the crypto or network upload fails.
 */
export async function uploadFile(file, folder, masterKey) {
  // 1. Prepare keys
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

  // 2. Initialize Upload
  const initRes = await uploadInit(payload);

  // Deduplication check: if file exists on S3, backend skips upload
  if (initRes.exists) {
    return { folder_file_id: initRes.folder_file_id, file_id: initRes.file_id };
  }

  const { part_size, number_of_parts, presigned_urls, s3_key, upload_id, folder_file_id, file_id } =
    initRes;

  // 3. Process Multipart Upload
  const parts = [];
  for (let i = 0; i < number_of_parts; i++) {
    const start = i * part_size;
    const end = Math.min(start + part_size, EFile.size);
    const chunk = EFile.slice(start, end);
    const url = presigned_urls[i].url;
    const partNumber = i + 1;

    // Direct PUT to S3
    const putRes = await fetch(url, {
      method: "PUT",
      body: chunk
    });

    if (!putRes.ok) throw new Error(`Upload part ${partNumber} failed`);

    // ETag is required by S3 for the 'CompleteMultipartUpload' call
    const etag = putRes.headers.get("ETag") || putRes.headers.get("etag");
    if (!etag) throw new Error(`No ETag from part ${partNumber}`);
    const etagVal = etag.trim().replace(/^"|"$/g, "");

    parts.push({ PartNumber: partNumber, ETag: etagVal });
  }

  // 4. Finalize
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
 * Executes the full Zero-Knowledge download and decryption flow.
 * * Steps:
 * 1. Fetch metadata and presigned download URL from API.
 * 2. Unwrapped the Folder Key (FolK) using Master Key.
 * 3. Unwrap the File Key (F) using the Folder Key.
 * 4. Fetch encrypted blob from S3.
 * 5. Decrypt blob using F.
 * 6. Trigger browser download.
 * * @async
 * @param {string} folderFileId - The unique ID for the file within its folder context.
 * @param {string} masterKey - The user's derived master key (forge binary string).
 * @returns {Promise<void>}
 * @throws {Error} If keys are missing or decryption fails.
 */
export async function downloadFile(folderFileId, masterKey) {
  const meta = await downloadMeta(folderFileId);
  if (!meta.encrypted_folder_key) {
    throw new Error("Download not available for this file (missing folder key).");
  }

  // 1. Recursive decryption of key hierarchy
  const FolK = decryptFolderKey(meta.encrypted_folder_key, masterKey);
  const F = await decryptKeyWithFolderKey(meta.encrypted_file_key, FolK);

  // 2. Data Retrieval
  const res = await fetch(meta.download_url);
  if (!res.ok) throw new Error("Failed to fetch file from storage");

  const encryptedBlob = await res.blob();

  // 3. Decryption and File Save
  const decrypted = await decryptFile(encryptedBlob, F);

  // Create a temporary link to trigger the save dialog
  const a = document.createElement("a");
  a.href = URL.createObjectURL(decrypted);
  a.download = meta.file_name;
  a.click();

  // Cleanup
  URL.revokeObjectURL(a.href);
}