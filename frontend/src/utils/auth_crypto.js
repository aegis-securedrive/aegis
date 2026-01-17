import forge from "node-forge";

/* hash password and split the hash */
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

/* Generate RSA key pair */
const generateKeyPair = () => {
    return new Promise((resolve, reject) => {
        forge.pki.rsa.generateKeyPair({bits: 4096, workers: -1}, (err, keypair) => {
            if (err) return reject(err);
            resolve({
                publicKey: forge.pki.publicKeyToPem(keypair.publicKey),
                privateKey: forge.pki.privateKeyToPem(keypair.privateKey)
            });
        });
    });
};

/* Encrypt PrivateKey with master key */
const encryptPrivateKey = (privateKey, masterKey) => {
    const iv = forge.random.getBytesSync(12);
    const cipher = forge.cipher.createCipher('AES-GCM', masterKey);

    cipher.start({iv: iv});
    cipher.update(forge.util.createBuffer(privateKey, 'utf8'));
    cipher.finish();

    return {
        encryptedPrivateKey: forge.util.encode64(cipher.output.getBytes()),
        iv: forge.util.encode64(iv),
        tag: forge.util.encode64(cipher.mode.tag.getBytes())
    };
};

/* Generate folder key and encrypt with master key */
const generateAndEncryptFolderKey = (masterKey) => {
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

/* Everything put together */
export const initiateRegistration = async (email, password) => {
    const { masterKey, authHash } = await hashPassword(email, password);
    
    const { publicKey, privateKey } = await generateKeyPair();
    
    const encryptedPrivateKey = encryptPrivateKey(privateKey, masterKey);
    const encryptedFolderKey = generateAndEncryptFolderKey(masterKey);

    return {
        authHash: forge.util.encode64(authHash),
        rsa_public_key: publicKey,
        rsa_encrypted_private_key: encryptedPrivateKey,
        rsa_encrypted_folder_key: encryptedFolderKey
    };
};