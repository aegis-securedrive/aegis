import forge from "node-forge";
import { generateAndEncryptFolderKey } from "./folder_crypto";

/**
 * Derives a Master Key and an Authentication Hash from a user's credentials using Argon2id.
 * The resulting 64-byte hash is split into two 32-byte segments.
 * * @async
 * @param {string} email - The user's email address (used as the salt).
 * @param {string} password - The user's plain-text password.
 * @returns {Promise<{masterKey: string, authHash: string}>} An object containing the derived Master Key (bytes 0-31) and Auth Hash (bytes 32-63) as binary strings.
 */
export const hashPassword = async (email, password) => {
    const argon2 = window.argon2;
    const salt = String(email);
    const pass = String(password);

    const hashResult = await argon2.hash({
        pass: pass,
        salt: salt,
        time: 10,
        mem: 65536,
        hashLen: 64,
        type: 2
    });

    const fullHash = forge.util.createBuffer(hashResult.hash).getBytes();

    return {
        masterKey: fullHash.slice(0, 32),
        authHash: fullHash.slice(32, 64)
    };
};

/**
 * Generates a high-entropy RSA-4096 key pair for identity and file sharing.
 * * @returns {Promise<{publicKey: string, privateKey: string}>} A promise resolving to PEM-formatted public and private keys.
 */
const generateKeyPair = () => {
    return new Promise((resolve, reject) => {
        forge.pki.rsa.generateKeyPair({ bits: 4096, workers: -1 }, (err, keypair) => {
            if (err) return reject(err);
            resolve({
                publicKey: forge.pki.publicKeyToPem(keypair.publicKey),
                privateKey: forge.pki.privateKeyToPem(keypair.privateKey)
            });
        });
    });
};

/**
 * Encrypts the generated RSA Private Key using the derived Master Key.
 * Employs AES-GCM for authenticated encryption.
 * * @param {string} privateKey - The PEM-formatted RSA private key.
 * @param {string} masterKey - The 32-byte binary string derived from the password.
 * @returns {{encryptedPrivateKey: string, iv: string, tag: string}} Base64 encoded ciphertext, IV, and authentication tag.
 */
const encryptPrivateKey = (privateKey, masterKey) => {
    const iv = forge.random.getBytesSync(12);
    const cipher = forge.cipher.createCipher('AES-GCM', masterKey);

    cipher.start({ iv: iv });
    cipher.update(forge.util.createBuffer(privateKey, 'utf8'));
    cipher.finish();

    return {
        encryptedPrivateKey: forge.util.encode64(cipher.output.getBytes()),
        iv: forge.util.encode64(iv),
        tag: forge.util.encode64(cipher.mode.tag.getBytes())
    };
};

/**
 * Orchestrates the full cryptographic registration sequence.
 * This includes key derivation, RSA generation, and recursive key encryption.
 * * @async
 * @param {string} email - User's email.
 * @param {string} password - User's password.
 * @returns {Promise<Object>} The complete registration payload ready for the backend.
 */
export const initiateRegistration = async (email, password) => {
    const { masterKey, authHash } = await hashPassword(email, password);

    const { publicKey, privateKey } = await generateKeyPair();

    const encryptedPrivateKey = encryptPrivateKey(privateKey, masterKey);
    const rootFolderKey = generateAndEncryptFolderKey(masterKey);
    const sharedFolderKey = generateAndEncryptFolderKey(masterKey);

    return {
        authHash: forge.util.encode64(authHash),
        rsa_public_key: publicKey,
        rsa_encrypted_private_key: encryptedPrivateKey,
        encrypted_root_folder_key: rootFolderKey,
        encrypted_shared_folder_key: sharedFolderKey
    };
};