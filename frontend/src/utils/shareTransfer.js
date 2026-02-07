import { preparePublicShareData } from "./share_crypto";
import { makeFilePublic, getPublicFileData } from "./api";
import { decryptFolderKey } from "./folder_crypto";
import { decryptFile, decryptKeyWithFolderKey, hashBuffer } from "./file_crypto";
import forge from "node-forge"

/**
 * Full flow for the sender to make a file public.
 * @param {Object} fileObj - The file object from the dashboard (contains encrypted_file_key, etc.)
 * @param {Object} folder - The folder object containing the encryptedFolderKey
 * @param {string} masterKey - User's master key
 * @returns {string} The complete shareable URL
 */
export async function shareFilePublicly(fileObj, folder, masterKey) {
  try {
    // 1. Decrypt the Folder Key using Master Key
    const FolK = decryptFolderKey(folder.encrypted_folder_key, masterKey);

    // 2. Perform the cryptographic wrapping
    const { publicHash, wrappedKeyStr, hashHex } = await preparePublicShareData(fileObj, FolK);

    // 3. Notify the backend to flip the 'public' bit and store the hash
    // Note: Use the ID property that matches your dashboard (folder_file_id or id)
    const folderFileId = fileObj.folder_file_id || fileObj.id;
    await makeFilePublic(folderFileId, publicHash);

    // 4. Construct the Zero-Knowledge Link
    // Format: domain.com/public/download/{file_id}?k={wrappedKey}#{xyz}
    const baseUrl = window.location.origin;
    const fileId = fileObj.file_id;
    const encodedK = encodeURIComponent(wrappedKeyStr);
    
    const publicLink = `${baseUrl}/public/download/${folderFileId}?k=${encodedK}#${hashHex}`;

    return publicLink;
  } catch (err) {
    console.error("Failed to initiate public share:", err);
    throw new Error(err.message || "Public sharing flow failed.");
  }
}

export async function processPublicDownload(folderFileId, wrappedKey, hashHex) {
    const meta = await getPublicFileData(folderFileId);
    const hashBytesRaw = forge.util.hexToBytes(hashHex);
    const hashUint8 = new Uint8Array(Array.from(hashBytesRaw, (c) => c.charCodeAt(0)));
    const localHash = await hashBuffer(hashUint8)

    if (localHash !== meta.public_hash) {
        throw new Error("Security verification failed, invalid file details");
    }

    const F = await decryptKeyWithFolderKey(wrappedKey, hashUint8);

    const resFile = await fetch(meta.download_url);
    if (!resFile.ok) throw new Error("Storage access failed");
    const encryptedBlob = await resFile.blob();
    const decryptedBlob = await decryptFile(encryptedBlob, F);

    const url = URL.createObjectURL(decryptedBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = meta.file_name;
    document.body.appendChild(a);
    a.click();  

    setTimeout(() => {
        URL.revokeObjectURL(url);
        document.body.removeChild(a)
    }, 100);
}