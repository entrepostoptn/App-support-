import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

const VAULT_DOC_PATH = 'vaultConfig';
const VAULT_DOC_ID = 'primary';

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importAesKey(rawB64: string): Promise<CryptoKey> {
  const rawBytes = base64ToBytes(rawB64);
  return crypto.subtle.importKey(
    'raw',
    rawBytes.buffer as ArrayBuffer,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function getOrCreateVaultKey(): Promise<CryptoKey> {
  const ref = doc(db, VAULT_DOC_PATH, VAULT_DOC_ID);
  try {
    const snap = await getDoc(ref);
    if (snap.exists() && typeof snap.data().keyMaterial === 'string') {
      return await importAesKey(snap.data().keyMaterial);
    }
    const randomBytes = crypto.getRandomValues(new Uint8Array(32));
    const keyMaterial = bytesToBase64(randomBytes);
    await setDoc(ref, {
      keyMaterial,
      updatedAt: new Date().toISOString(),
    });
    return await importAesKey(keyMaterial);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${VAULT_DOC_PATH}/${VAULT_DOC_ID}`);
  }
}

export async function encryptSecret(plainText: string): Promise<{ encryptedPassword: string; iv: string }> {
  if (!plainText) {
    return { encryptedPassword: '', iv: '' };
  }
  const key = await getOrCreateVaultKey();
  const ivBytes = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plainText);
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: ivBytes },
    key,
    encoded
  );
  return {
    encryptedPassword: bytesToBase64(new Uint8Array(cipherBuffer)),
    iv: bytesToBase64(ivBytes),
  };
}

export async function decryptSecret(encryptedPassword: string, iv: string): Promise<string> {
  if (!encryptedPassword || !iv) {
    return '';
  }
  const key = await getOrCreateVaultKey();
  const ivBytes = base64ToBytes(iv);
  const cipherBytes = base64ToBytes(encryptedPassword);
  const plainBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: ivBytes.buffer as ArrayBuffer },
    key,
    cipherBytes.buffer as ArrayBuffer
  );
  return new TextDecoder().decode(plainBuffer);
}
