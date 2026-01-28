/**
 * File encryption helpers using WebCrypto API.
 * - Hash(File) = F, Encrypt(File, F) = EFile, Hash(EFile) = G
 * - EFK = Encrypt(F, FolK); decrypt EFolK with master key to get FolK.
 */
import forge from "node-forge";

const AES_GCM_IV_LEN = 12;
const AES_GCM_TAG_LEN = 16;
const KEY_LEN = 256;

function bufToHex(buf) {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function hexToBuf(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes.buffer;
}

/**
 * Hash a file with SHA-256. Returns raw 32-byte ArrayBuffer (F).
 */
export async function hashFile(file) {
  const buf = await file.arrayBuffer();
  return await crypto.subtle.digest("SHA-256", buf);
}

/**
 * Hash a buffer or Blob with SHA-256. Returns hex string for content_hash (G).
 */
export async function hashBuffer(buffer) {
  const buf = buffer instanceof Blob ? await buffer.arrayBuffer() : buffer;
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return bufToHex(digest);
}

/**
 * Import raw key material as CryptoKey for AES-GCM.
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
 * Encrypt file with F as key. Output: IV (12) || tag (16) || ciphertext.
 * Returns Blob.
 */
export async function encryptFile(file, F) {
  const key = await importRawKey(F);
  const plain = await file.arrayBuffer();
  const iv = crypto.getRandomValues(new Uint8Array(AES_GCM_IV_LEN));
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
 * Decrypt EFile with F. Input Blob: IV || tag || ciphertext.
 * Returns Blob (decrypted file).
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
 * Encrypt F (32-byte ArrayBuffer) with FolK. FolK is CryptoKey or raw ArrayBuffer.
 * Returns { encryptedKey, iv, tag } base64, same format as auth_crypto (for API).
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
 * Decrypt EFK (JSON string or object { encryptedKey, iv, tag } base64) with FolK.
 * Returns F as ArrayBuffer.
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
  const combined = new Uint8Array(ciphertext.length + tag.length);
  combined.set(ciphertext, 0);
  combined.set(tag, ciphertext.length);
  return await crypto.subtle.decrypt(
    { name: "AES-GCM", iv, tagLength: AES_GCM_TAG_LEN * 8 },
    key,
    combined
  );
}

/**
 * Decrypt EFolK (encrypted folder key, JSON { encryptedKey, iv, tag }) with master key.
 * Uses forge to match auth_crypto encryption. Returns FolK as Uint8Array (32 bytes).
 */
export function decryptFolderKey(EFolK, masterKey) {
  const obj = typeof EFolK === "string" ? JSON.parse(EFolK) : EFolK;
  const encryptedKey = forge.util.decode64(obj.encryptedKey);
  const iv = forge.util.decode64(obj.iv);
  const tag = forge.util.decode64(obj.tag);
  const decipher = forge.cipher.createDecipher("AES-GCM", masterKey);
  decipher.start({ iv, tag: forge.util.createBuffer(tag) });
  decipher.update(forge.util.createBuffer(encryptedKey));
  if (!decipher.finish()) throw new Error("EFolK decrypt failed");
  const out = decipher.output.getBytes();
  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i);
  return bytes;
}
