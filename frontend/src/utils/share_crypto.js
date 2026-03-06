import forge from "node-forge"
import { decryptKeyWithFolderKey, encryptKeyWithFolderKey, hashBuffer } from "./file_crypto"
import { decryptFolderKey } from "./folder_crypto"

export async function preparePublicShareData(fileObj, folderKey) {
    const F = await decryptKeyWithFolderKey(fileObj.encrypted_folder_key, folderKey);

    const hashBytes = crypto.getRandomValues(new Uint8Array(32));
    const hashHex = Array.from(hashBytes)
                    .map(b => b.toString(16).padStart(2, "0"))
                    .join("");

    const publicHash = await hashBuffer(hashBytes)

    const wrappedKeyObj = await encryptKeyWithFolderKey(F, hashBytes);
    const wrappedKeyStr = JSON.stringify(wrappedKeyObj);

    return {
        publicHash,
        wrappedKeyStr,
        hashHex
    };
}

/**
 * Decrypts the user's RSA Private Key using their Master Key.
 * @param {Object|string} encryptedPrivKeyObj - The {encryptedPrivateKey, iv, tag} object.
 * @param {string} masterKey - The user's derived master key (binary string).
 * @returns {string} The decrypted PEM-formatted RSA Private Key.
 */
export const decryptRSAPrivateKey = (encryptedPrivKeyObj, masterKey) => {
    // 1. Unwrap as many layers of strings as necessary
    let obj = encryptedPrivKeyObj;
    let attempts = 0;
    while (typeof obj === 'string' && attempts < 5) {
        try {
            obj = JSON.parse(obj);
            attempts++;
        } catch (e) {
            break; // Stop if it's a string that can't be parsed anymore
        }
    }

    // 2. Validate the unwrapped object
    if (!obj || !obj.iv || !obj.tag || !obj.encryptedPrivateKey) {
        console.error("Malformed RSA Key Object after parsing:", obj);
        throw new Error("RSA Key is missing iv, tag, or encryptedPrivateKey.");
    }
    
    // 3. Decrypt using forge
    const decipher = forge.cipher.createDecipher('AES-GCM', masterKey);
    decipher.start({
        iv: forge.util.decode64(obj.iv),
        tag: forge.util.decode64(obj.tag)
    });
    decipher.update(forge.util.createBuffer(forge.util.decode64(obj.encryptedPrivateKey)));
    
    const pass = decipher.finish();
    if (!pass) throw new Error("Failed to unlock RSA private key. Master Key may be invalid.");
    
    return decipher.output.toString('utf8');
};
/**
 * Encrypts the AES File Key (F) using a recipient's RSA Public Key.
 * @param {ArrayBuffer} F - The raw File Key.
 * @param {string} pemPublicKey - The recipient's PEM-formatted RSA Public Key.
 * @returns {string} Base64 encoded RSA ciphertext.
 */
export const encryptKeyWithRSAPublicKey = (F, pemPublicKey) => {
    const publicKey = forge.pki.publicKeyFromPem(pemPublicKey);
    const fString = forge.util.createBuffer(F).getBytes();
    const encrypted = publicKey.encrypt(fString, "RSA-OAEP", {
        md: forge.md.sha256.create(),
        mgfi: {md: forge.md.sha256.create() }
    });
    return forge.util.encode64(encrypted)
};

/**
 * Decrypts the wrapped AES File Key (F) using the user's RSA Private Key.
 * @param {string} wrappedKeyB64 - The Base64 encoded RSA ciphertext.
 * @param {string} pemPrivateKey - The user's PEM-formatted RSA Private Key.
 * @returns {ArrayBuffer} The raw File Key (F) ready for WebCrypto.
 */
export const decryptKeyWithRSAPrivateKey = (wrappedKeyB64, pemPrivateKey) => {
    const privateKey = forge.pki.privateKeyFromPem(pemPrivateKey);
    const encryptedBytes = forge.util.decode64(wrappedKeyB64);
    
    const decryptedString = privateKey.decrypt(encryptedBytes, 'RSA-OAEP', {
        md: forge.md.sha256.create(),
        mgf1: { md: forge.md.sha256.create() }
    });
    
    // Convert the forge string back to an ArrayBuffer for WebCrypto
    const buf = new ArrayBuffer(decryptedString.length);
    const view = new Uint8Array(buf);
    for (let i = 0; i < decryptedString.length; i++) {
        view[i] = decryptedString.charCodeAt(i);
    }
    return buf;
};

/**
 * Generates a random 32-byte hex string to serve as the URL hash (#ShareKey).
 * @returns {string} 64-character hex string.
 */
export const generateShareKeyHex = () => {
    const array = new Uint8Array(32);
    window.crypto.getRandomValues(array);
    return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
};