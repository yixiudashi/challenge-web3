import { createHash } from 'node:crypto';

const nickname = 'joffrey';

const optionalCharacters = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

let prefixNonce = '';
let lastNonceIndex = optionalCharacters.length - 1;

const getNonce = () => {
    lastNonceIndex++
    if (lastNonceIndex >= optionalCharacters.length) {
      lastNonceIndex = 0;
    }
    return prefixNonce + optionalCharacters[lastNonceIndex];
}

let startTime = Date.now();
while (true) {
  const nonce = getNonce();
  const hash = createHash('sha256').update(nickname + nonce).digest('hex');
  if (hash.startsWith('0000')) {
    console.log('nonce', nonce);
    console.log('hash', hash);
    break;
  }
}
console.log(`Time taken: ${Date.now() - startTime}ms`);

prefixNonce = '';
lastNonceIndex = optionalCharacters.length - 1;

startTime = Date.now();
while (true) {
  const nonce = getNonce();
  const hash = createHash('sha256').update(nickname + nonce).digest('hex');
  if (hash.startsWith('00000')) {
    console.log('nonce', nonce);
    console.log('hash', hash);
    break;
  }
}
console.log(`Time taken: ${Date.now() - startTime}ms`);
