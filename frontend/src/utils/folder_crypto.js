/* Generate folder key and encrypt with master key */
import forge from 'node-forge';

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