import { preparePublicShareData } from "./share_crypto";
import { makeFilePublic, getPublicFileData, initiatePrivateShare, confirmPrivateShare, getPrivateShareDownload } from "./api";
import { decryptFolderKey } from "./folder_crypto";
import { decryptFile, decryptKeyWithFolderKey, hashBuffer } from "./file_crypto";
import { encryptKeyWithRSAPublicKey, decryptKeyWithRSAPrivateKey, decryptRSAPrivateKey } from "./share_crypto";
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


/**
 * Full flow for the sender to authorize private access for specific users.
 * @param {Object} fileObj - The file object from the dashboard.
 * @param {Object} folder - The folder object containing the encrypted_folder_key.
 * @param {Array<string>} emailsArray - List of recipient emails.
 * @param {string} masterKey - User's master key.
 * @returns {Promise<{sharedCount: number, not_found: Array<string>}>} Share results.
 */
export async function shareFilePrivately(fileObj, folder, emailsArray, masterKey) {
  try {
    const folderFileId = fileObj.folder_file_id || fileObj.id;

    // 1. Decrypt the actual Folder Key using Master Key
    const FolK = await decryptFolderKey(folder.encrypted_folder_key, masterKey);
    
    // 2. Unwrap the File Key (F) using the Folder Key
    // IMPORTANT: We read 'encrypted_folder_key' from the fileObj because of the backend schema
    const fileKeyData = fileObj.encrypted_folder_key;

    if (!fileKeyData) {
        console.error("Malformed file object:", fileObj);
        throw new Error("Missing encrypted key data on the file object.");
    }
    
    const F = await decryptKeyWithFolderKey(fileKeyData, FolK);

    // 3. Initiate Share (Fetch Public Keys for valid users)
    const initRes = await initiatePrivateShare(folderFileId, emailsArray);
    const { recipients, not_found } = initRes;

    if (recipients.length === 0) {
      return { sharedCount: 0, not_found };
    }

    // 4. Wrap the File Key for each valid recipient using their RSA Public Key
    const confirmPayload = recipients.map(user => {
      const wrappedKey = encryptKeyWithRSAPublicKey(F, user.public_key);
      return {
        to_user_id: user.id,
        folder_file_id: folderFileId,
        wrapped_key: wrappedKey
      };
    });

    // 5. Confirm Share (Save to DB & Trigger Emails)
    await confirmPrivateShare(confirmPayload);

    return { 
      sharedCount: recipients.length, 
      not_found: not_found 
    };
  } catch (err) {
    console.error("Failed to initiate private share:", err);
    throw new Error(err.message || "Private sharing flow failed.");
  }
}

/**
 * Full flow for a receiver to download and decrypt a privately shared file.
 * @param {string} fileId - The ID of the shared file (folder_file_id).
 * @param {string} masterKey - Current user's Master Key.
 * @param {string|Object} encryptedRsaPrivKey - Current user's encrypted RSA private key.
 * @returns {Promise<void>} Triggers a browser download.
 */
export async function downloadPrivateFile(fileId, masterKey, encryptedRsaPrivKey) {
  try {
    if (!encryptedRsaPrivKey) {
      throw new Error("RSA Private Key is missing. Please re-authenticate.");
    }

    // 1. Fetch the wrapped key and S3 download URL from the server
    const shareMeta = await getPrivateShareDownload(fileId);

    // 2. Decrypt the user's RSA Private Key using their Master Key
    const rsaPrivPem = await decryptRSAPrivateKey(encryptedRsaPrivKey, masterKey);

    // 3. Unwrap the File Key (F) using the RSA Private Key
    const F = await decryptKeyWithRSAPrivateKey(shareMeta.wrapped_key, rsaPrivPem);

    // 4. Download the encrypted Blob from S3
    const res = await fetch(shareMeta.download_url);
    if (!res.ok) throw new Error("Failed to fetch shared file from storage. Link may have expired.");
    const encryptedBlob = await res.blob();

    // 5. Decrypt the file bytes using the File Key
    const decryptedBlob = await decryptFile(encryptedBlob, F);

    // 6. Execute browser download
    const url = URL.createObjectURL(decryptedBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = shareMeta.file_name;
    document.body.appendChild(a);
    a.click();
    
    // Cleanup
    setTimeout(() => {
      URL.revokeObjectURL(url);
      document.body.removeChild(a);
    }, 100);

  } catch (err) {
    console.error("Failed to download private share:", err);
    throw new Error(err.message || "Private download flow failed.");
  }
}