import { preparePublicShareData } from "./share_crypto";
import { makeFilePublic, getPublicFileData, initiatePrivateShare, confirmPrivateShare, getPrivateShareDownload, initiatePrivateFolderShare, confirmPrivateFolderShare } from "./api";
import { decryptFolderKey } from "./folder_crypto";
import { decryptFile, decryptKeyWithFolderKey, encryptKeyWithFolderKey, hashBuffer } from "./file_crypto";
import { encryptKeyWithRSAPublicKey, decryptKeyWithRSAPrivateKey, decryptRSAPrivateKey, generateShareKeyHex } from "./share_crypto";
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

/**
 * Takes the flat tree from the API, decrypts all folders using the MasterKey,
 * and recursively bridges the subfolders by encrypting them with their parent's key.
 * * @param {Array} flatTree - The array of folder objects from the GET /tree API.
 * @param {string} targetFolderId - The UUID of the root folder being shared.
 * @param {string} masterKey - The user's derived Master Key (forge binary string).
 * @returns {Promise<Object>} The #ShareKey and the API payload.
 */
export const buildHierarchicalPayload = async (flatTree, targetFolderId, masterKey) => {
  const rawKeys = {};

  for (const node of flatTree) {
    try {
      const rawKey = decryptFolderKey(node.encrypted_folder_key, masterKey);
      rawKeys[node.folder_id] = rawKey;
    } catch (err) {
      console.error(`Failed to decrypt folder ${node.folder_id} with MasterKey`, err);
      throw new Error("MasterKey decryption failed for one or more subfolders.");
    }
  }

  const shareKeyHex = generateShareKeyHex();
  const shareKeyBytes = new Uint8Array(shareKeyHex.length/2);
  for (let i = 0; i < shareKeyHex.length; i += 2) {
    shareKeyBytes[i / 2] = parseInt(shareKeyHex.slice(i, i + 2), 16);
  }

  let public_folder_key_str = "";
  const subfolders = [];

  for (const node of flatTree) {
    const rawFolderKey = rawKeys[node.folder_id]
    if (node.folder_id === targetFolderId) {
      const wrappedKeyObj = await encryptKeyWithFolderKey(rawFolderKey, shareKeyBytes);
      public_folder_key_str = JSON.stringify(wrappedKeyObj);
    } else {
      const rawParentKey = rawKeys[node.parent_id];
      const wrappedSubfolderKeyObj = await encryptKeyWithFolderKey(rawFolderKey, rawParentKey);
      
      subfolders.push({
        folder_id: node.folder_id,
        public_subfolder_key: JSON.stringify(wrappedSubfolderKeyObj)
      });
    }
  }

  return {
    shareKeyHex,
    apiPayload: {
      public_folder_key: public_folder_key_str,
      subfolders: subfolders
    }
  }
}

/**
 * Decrypts a folder key using either the URL Hash (for root) or the Parent's raw key (for subfolders).
 */
export const unlockPublicFolderKey = async (folderObj, shareKeyHex, parentRawKey = null) => {
    try {
        if (folderObj.public_folder_key && shareKeyHex) {
            // It's the Root Folder: Decrypt using the URL Hash
            const shareKeyBytes = new Uint8Array(shareKeyHex.length / 2);
            for (let i = 0; i < shareKeyHex.length; i += 2) {
                shareKeyBytes[i / 2] = parseInt(shareKeyHex.slice(i, i + 2), 16);
            }
            return await decryptKeyWithFolderKey(folderObj.public_folder_key, shareKeyBytes);
        } else if (folderObj.public_subfolder_key && parentRawKey) {
            // It's a Subfolder: Decrypt using the Parent's Raw Key
            return await decryptKeyWithFolderKey(folderObj.public_subfolder_key, parentRawKey);
        }
        throw new Error("Missing necessary keys to decrypt this folder.");
    } catch (err) {
        console.error("Decryption failed:", err);
        throw new Error("Invalid link or corrupted decryption keys.");
    }
};

/**
 * Decrypts and downloads a file from inside a public folder.
 */
export const downloadPublicFolderFile = async (fileObj, rawFolderKey) => {
    // 1. Unwrap the File Key (F) using the decrypted Folder Key
    const F = await decryptKeyWithFolderKey(fileObj.encrypted_file_key, rawFolderKey);

    // 2. Fetch the encrypted Blob from S3
    const res = await fetch(fileObj.download_url);
    if (!res.ok) throw new Error("Storage access failed. Link may have expired.");
    const encryptedBlob = await res.blob();

    // 3. Decrypt the file
    const decryptedBlob = await decryptFile(encryptedBlob, F);

    // 4. Trigger Browser Download
    const url = URL.createObjectURL(decryptedBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileObj.name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
        URL.revokeObjectURL(url);
        document.body.removeChild(a);
    }, 100);
};

export async function shareFolderPrivately(folderId, emailsArray, masterKey) {
  try {
    // 1. Initiate API Call and get the folder tree
    const { folder, subfolders, recipients, not_found } = await initiatePrivateFolderShare(folderId, emailsArray);

    if (recipients.length === 0) return { sharedCount: 0, not_found };

    // 2. Decrypt all folders using the MasterKey
    const rawKeys = {};
    rawKeys[folder.folder_id] = decryptFolderKey(folder.encrypted_folder_key, masterKey);

    for (const sub of subfolders) {
      rawKeys[sub.folder_id] = decryptFolderKey(sub.encrypted_folder_key, masterKey);
    }

    // 3. THE FIX: Always generate public_subfolder_keys (Self-Healing)
    const subfolder_updates = [];
    for (const sub of subfolders) {
      const rawFolderKey = rawKeys[sub.folder_id];
      const rawParentKey = rawKeys[sub.parent_id];
      
      // We removed the 'if (!sub.public_subfolder_key)' check!
      // This forces the math to run perfectly every time.
      if (rawFolderKey && rawParentKey) {
        const wrappedObj = await encryptKeyWithFolderKey(rawFolderKey, rawParentKey);
        subfolder_updates.push({
          user_folder_id: sub.user_folder_id,
          folder_id: sub.folder_id,
          public_subfolder_key: JSON.stringify(wrappedObj)
        });
      }
    }

    // 4. Wrap the Root Folder Key with Recipients' RSA Public Keys
    const rootRawKey = rawKeys[folder.folder_id];
    const shares = recipients.map(user => {
      const wrappedKey = encryptKeyWithRSAPublicKey(rootRawKey, user.public_key);
      return { to_user_id: user.id, wrapped_key: wrappedKey };
    });

    // 5. Confirm Share
    await confirmPrivateFolderShare({
      folder_id: folder.folder_id,
      subfolder_updates,
      shares
    });

    return { sharedCount: recipients.length, not_found };
  } catch (err) {
    console.error("Failed to share folder privately:", err);
    throw new Error(err.message || "Private folder sharing flow failed.");
  }
}
/**
 * Unlocks the ROOT of a privately shared folder using the user's RSA Private Key.
 */
export async function unlockPrivateSharedFolder(sharedFolderObj, masterKey, encryptedRsaPrivKey) {
  try {
    // 1. Decrypt the user's RSA Private Key
    const rsaPrivPem = decryptRSAPrivateKey(encryptedRsaPrivKey, masterKey);

    // --- THE FIX: Read from wrapped_key, not encrypted_folder_key ---
    const rsaCiphertext = sharedFolderObj.wrapped_key; 
    
    if (!rsaCiphertext) {
        throw new Error("Missing wrapped key in shared folder object.");
    }

    // 2. Unwrap the root Folder Key using the RSA Private Key
    const rawFolderKey = decryptKeyWithRSAPrivateKey(rsaCiphertext, rsaPrivPem);

    return rawFolderKey;
  } catch (err) {
    console.error("Failed to unlock shared folder:", err);
    throw new Error("Could not decrypt shared folder access.");
  }
}