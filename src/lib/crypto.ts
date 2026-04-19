import * as nacl from 'tweetnacl';
import { decodeBase64, encodeBase64, decodeUTF8, encodeUTF8 } from 'tweetnacl-util';
import CryptoJS from 'crypto-js';

/**
 * ChatPoP End-to-End Encryption Service
 * 
 * Uses Curve25519 (tweetnacl) for key exchange and AES-GCM or similar for bulk encryption.
 * For simplicity in this demo while maintaining high security:
 * 1. Each user has a permanent Ed25519 keypair for identity and encryption.
 * 2. Messages are encrypted using a shared secret derived from ECDH (Diffie-Hellman).
 * 3. Group chats use a room-specific symmetric key shared among members.
 */

export interface KeyPair {
  publicKey: string;
  secretKey: string;
}

export const encryptionService = {
  generateKeyPair(): KeyPair {
    const pair = nacl.box.keyPair();
    return {
      publicKey: encodeBase64(pair.publicKey),
      secretKey: encodeBase64(pair.secretKey)
    };
  },

  deriveSharedSecret(mySecretKey: string, theirPublicKey: string): Uint8Array {
    return nacl.box.before(decodeBase64(theirPublicKey), decodeBase64(mySecretKey));
  },

  encryptContent(content: string, sharedSecret: Uint8Array): { encrypted: string; nonce: string } {
    const nonce = nacl.randomBytes(nacl.box.nonceLength);
    // For direct message, we use box.after which uses the shared secret
    const messageUint8 = decodeUTF8(content);
    const encrypted = nacl.box.after(messageUint8, nonce, sharedSecret);
    return {
      encrypted: encodeBase64(encrypted),
      nonce: encodeBase64(nonce)
    };
  },

  decryptContent(encryptedBase64: string, nonceBase64: string, sharedSecret: Uint8Array): string | null {
    try {
      const encrypted = decodeBase64(encryptedBase64);
      const nonce = decodeBase64(nonceBase64);
      const decrypted = nacl.box.open.after(encrypted, nonce, sharedSecret);
      if (!decrypted) return null;
      return encodeUTF8(decrypted);
    } catch (e) {
      console.error('Decryption failed', e);
      return null;
    }
  },

  // For group chats, we can use a simpler AES encryption with a shared room key
  encryptWithKey(content: string, key: string): string {
    return CryptoJS.AES.encrypt(content, key).toString();
  },

  decryptWithKey(encrypted: string, key: string): string | null {
    try {
      const bytes = CryptoJS.AES.decrypt(encrypted, key);
      return bytes.toString(CryptoJS.enc.Utf8);
    } catch (e) {
      return null;
    }
  }
};
