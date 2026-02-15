/**
 * File encryption helpers using WebCrypto API.
 * * Cryptographic workflow:
 * 1. Hash(File) = F (The unique File Key)
 * 2. Encrypt(File, F) = EFile (The encrypted content)
 * 3. Hash(EFile) = G (The content hash for server-side deduplication)
 * 4. EFK = Encrypt(F, FolK) (The File Key wrapped by a Folder Key)
 * * @module file_crypto
 */
import forge from "node-forge";

/** @constant {number} length of the initialization vector in bytes */
const AES_GCM_IV_LEN = 12;
/** @constant {number} length of the authentication tag in bytes */
const AES_GCM_TAG_LEN = 16;
/** @constant {number} length of the AES key in bits */
const KEY_LEN = 256;

/**
 * Converts an ArrayBuffer to a hex string.
 * @param {ArrayBuffer} buf - The buffer to convert.
 * @returns {string} Hexadecimal representation.
 */
function bufToHex(buf) {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Converts a hex string to an ArrayBuffer.
 * @param {string} hex - The hex string.
 * @returns {ArrayBuffer} The resulting buffer.
 */
function hexToBuf(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes.buffer;
}

/**
 * Generates a SHA-256 hash of a file. This hash (F) serves as the 
 * symmetric key for the file to enable convergent encryption.
 * @async
 * @param {File} file - The raw file from an input element.
 * @returns {Promise<ArrayBuffer>} 32-byte digest (File Key).
 */
export async function hashFile(file) {
  const buf = await file.arrayBuffer();
  return await crypto.subtle.digest("SHA-256", buf);
}

/**
 * Generates a SHA-256 hash of an encrypted buffer. 
 * This is used as a unique identifier (G) for deduplication on S3.
 * @async
 * @param {Blob|ArrayBuffer} buffer - The encrypted data.
 * @returns {Promise<string>} Hex string of the hash.
 */
export async function hashBuffer(buffer) {
  const buf = buffer instanceof Blob ? await buffer.arrayBuffer() : buffer;
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return bufToHex(digest);
}

/**
 * Imports raw bytes into a WebCrypto CryptoKey object for AES-GCM operations.
 * @async
 * @param {ArrayBuffer|Uint8Array} raw - Raw key material.
 * @returns {Promise<CryptoKey>}
 */
async function importRawKey(raw) {
  const keyBuf = raw instanceof ArrayBuffer ? raw : new Uint8Array(raw).buffer;
  return await crypto.subtle.importKey(
    "raw",
    keyBuf,
    { name: "AES-GCM", length: KEY_LEN },
    false,
    ["encrypt", "decrypt"]
  );
}

/**
 * Encrypts a file using its own hash (F) as the key.
 * Derives a deterministic IV from F to ensure identical files produce identical ciphertexts.
 * @async
 * @param {File} file - File to encrypt.
 * @param {ArrayBuffer} F - The File Key (hash of the plaintext).
 * @returns {Promise<Blob>} A Blob containing [IV (12B)][Ciphertext + Tag].
 */
export async function encryptFile(file, F) {
  const key = await importRawKey(F);
  const plain = await file.arrayBuffer();
  // Deterministic IV for deduplication: first 12 bytes of the file hash
  const iv = new Uint8Array(F.slice(0, AES_GCM_IV_LEN));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, tagLength: AES_GCM_TAG_LEN * 8 },
    key,
    plain
  );
  const combined = new Uint8Array(iv.byteLength + encrypted.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(encrypted), iv.byteLength);

  return new Blob([combined]);
}

/**
 * Decrypts an encrypted Blob using the File Key (F).
 * @async
 * @param {Blob} encryptedBlob - The blob containing [IV][Ciphertext+Tag].
 * @param {ArrayBuffer} F - The File Key.
 * @returns {Promise<Blob>} The decrypted file content as a Blob.
 */
export async function decryptFile(encryptedBlob, F) {
  const key = await importRawKey(F);
  const buf = await encryptedBlob.arrayBuffer();
  const iv = buf.slice(0, AES_GCM_IV_LEN);
  const data = buf.slice(AES_GCM_IV_LEN);
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv, tagLength: AES_GCM_TAG_LEN * 8 },
    key,
    data
  );

  return new Blob([decrypted]);
}

/**
 * Wraps (encrypts) the File Key (F) with a Folder Key (FolK).
 * This allows sharing access to a file by sharing the folder it resides in.
 * @async
 * @param {ArrayBuffer} F - The File Key to be wrapped.
 * @param {CryptoKey|ArrayBuffer} FolK - The parent Folder Key.
 * @returns {Promise<{encryptedKey: string, iv: string, tag: string}>} Base64 encoded components.
 */
export async function encryptKeyWithFolderKey(F, FolK) {
  const key = FolK instanceof CryptoKey ? FolK : await importRawKey(FolK);
  const iv = crypto.getRandomValues(new Uint8Array(AES_GCM_IV_LEN));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, tagLength: AES_GCM_TAG_LEN * 8 },
    key,
    F
  );
  const enc = new Uint8Array(encrypted);
  const ciphertext = enc.slice(0, -AES_GCM_TAG_LEN);
  const tag = enc.slice(-AES_GCM_TAG_LEN);
  
  const b64 = (u8) => {
    const a = new Uint8Array(u8);
    let s = "";
    for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
    return forge.util.encode64(s);
  };

  return {
    encryptedKey: b64(ciphertext),
    iv: b64(iv),
    tag: b64(tag),
  };
}

/**
 * Unwraps (decrypts) an Encrypted File Key (EFK) using a Folder Key (FolK).
 * @async
 * @param {string|Object} EFK - The encrypted key object or JSON string from the API.
 * @param {CryptoKey|ArrayBuffer} FolK - The parent Folder Key.
 * @returns {Promise<ArrayBuffer>} The unwrapped File Key (F).
 */
export async function decryptKeyWithFolderKey(EFK, FolK) {
  const key = FolK instanceof CryptoKey ? FolK : await importRawKey(FolK);
  const obj = typeof EFK === "string" ? JSON.parse(EFK) : EFK;
  
  const decode64U8 = (b64) => {
    const s = forge.util.decode64(b64);
    return new Uint8Array(Array.from(s, (c) => c.charCodeAt(0)));
  };

  const iv = decode64U8(obj.iv);
  const ciphertext = decode64U8(obj.encryptedKey);
  const tag = decode64U8(obj.tag);
  
  // Reconstruct [Ciphertext][Tag] for WebCrypto
  const combined = new Uint8Array(ciphertext.length + tag.length);
  combined.set(ciphertext, 0);
  combined.set(tag, ciphertext.length);

  return await crypto.subtle.decrypt(
    { name: "AES-GCM", iv, tagLength: AES_GCM_TAG_LEN * 8 },
    key,
    combined
  );
}