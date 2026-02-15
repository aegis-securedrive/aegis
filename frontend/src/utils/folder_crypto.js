/**
 * Folder encryption helpers using node-forge.
 * This module handles the creation and wrapping of Folder Keys (FoK) which
 * act as the intermediate layer between the Master Key and individual File Keys.
 * @module folder_crypto
 */
import forge from 'node-forge';

/**
 * Generates a high-entropy 32-byte Folder Key (FoK) and encrypts it with the Master Key.
 * This is used during folder creation or registration to establish the key hierarchy.
 * * @param {string} masterKey - The user's derived master key (forge binary string).
 * @returns {Object} An object containing the Base64 encoded components.
 * @returns {string} return.encryptedKey - The encrypted Folder Key.
 * @returns {string} return.iv - The 12-byte initialization vector.
 * @returns {string} return.tag - The AES-GCM authentication tag.
 */
export const generateAndEncryptFolderKey = (masterKey) => {
  const folderKey = forge.random.getBytesSync(32);
  const iv = forge.random.getBytesSync(12);
  const cipher = forge.cipher.createCipher('AES-GCM', masterKey);

  cipher.start({ iv: iv });
  cipher.update(forge.util.createBuffer(folderKey));
  cipher.finish();

  return {
    encryptedKey: forge.util.encode64(cipher.output.getBytes()),
    iv: forge.util.encode64(iv),
    tag: forge.util.encode64(cipher.mode.tag.getBytes())
  };
};

/**
 * Decrypts an Encrypted Folder Key (EFolK) using the user's Master Key.
 * This function returns the raw bytes required by WebCrypto for file operations.
 * * @param {string|Object} EFolK - The encrypted folder key object or JSON string from the API.
 * @param {string} masterKey - The user's derived master key (forge binary string).
 * @returns {Uint8Array} The decrypted 32-byte Folder Key as a Uint8Array.
 * @throws {Error} If authentication fails (invalid tag) or decryption is unsuccessful.
 */
export function decryptFolderKey(EFolK, masterKey) {
  // Parse input if it arrives as a JSON string from the database
  const obj = typeof EFolK === "string" ? JSON.parse(EFolK) : EFolK;
  
  const encryptedKey = forge.util.decode64(obj.encryptedKey);
  const iv = forge.util.decode64(obj.iv);
  const tag = forge.util.decode64(obj.tag);
  
  const decipher = forge.cipher.createDecipher("AES-GCM", masterKey);
  
  decipher.start({ 
    iv: iv, 
    tag: forge.util.createBuffer(tag) 
  });
  
  decipher.update(forge.util.createBuffer(encryptedKey));
  
  // Verify GCM authentication tag
  if (!decipher.finish()) {
    throw new Error("EFolK decrypt failed: Authenticity could not be verified.");
  }
  
  const out = decipher.output.getBytes();
  
  // Convert forge binary string to Uint8Array for compatibility with WebCrypto Subtle
  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) {
    bytes[i] = out.charCodeAt(i);
  }
  
  return bytes;
}