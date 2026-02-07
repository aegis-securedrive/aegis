import forge from "node-forge"
import { decryptKeyWithFolderKey, encryptKeyWithFolderKey, hashBuffer } from "./file_crypto"
import { decryptFolderKey } from "./folder_crypto"

export async function preparePublicShareData(fileObj, folderKey) {
    const F = await decryptKeyWithFolderKey(fileObj.encrypted_file_key, folderKey);

    const rawBytes = forge.random.getBytesSync(32);
    const hashBytes = new Uint8Array(Array.from(rawBytes, c => c.charCodeAt(0)))
    const hashHex = forge.util.bytesToHex(hashBytes);

    const publicHash = await hashBuffer(hashBytes)

    const wrappedKeyObj = await encryptKeyWithFolderKey(F, hashBytes);
    const wrappedKeyStr = JSON.stringify(wrappedKeyObj);

    return {
        publicHash,
        wrappedKeyStr,
        hashHex
    };
}