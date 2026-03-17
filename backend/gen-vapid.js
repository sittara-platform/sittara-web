const webpush = require('web-push');
const fs = require('fs');
const path = require('path');

const vapidKeys = webpush.generateVAPIDKeys();

console.log('Public Key: ', vapidKeys.publicKey);
console.log('Private Key: ', vapidKeys.privateKey);

const backendEnvPath = path.join(__dirname, '.env');
const frontendEnvPath = path.join(__dirname, '..', 'frontend', '.env');

const backendAdd = `\n# Web Push
VAPID_PUBLIC_KEY=${vapidKeys.publicKey}
VAPID_PRIVATE_KEY=${vapidKeys.privateKey}\n`;

const frontendAdd = `\n# Web Push
VITE_VAPID_PUBLIC_KEY=${vapidKeys.publicKey}\n`;

fs.appendFileSync(backendEnvPath, backendAdd, 'utf8');
fs.appendFileSync(frontendEnvPath, frontendAdd, 'utf8');

console.log('Keys appended to .env files successfully.');
