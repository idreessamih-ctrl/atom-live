import crypto from 'crypto';
import fs from 'fs';

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: {
    type: 'spki',
    format: 'pem'
  },
  privateKeyEncoding: {
    type: 'pkcs8',
    format: 'pem'
  }
});

// Convert SPKI to OpenSSH format
const sshPubKey = crypto.createPublicKey(publicKey).export({ type: 'pkcs1', format: 'pem' });
console.log('Done');
