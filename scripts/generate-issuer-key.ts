import { generateIssuerPrivateKey } from '../src/infrastructure/cryptography/index.js';
import { updateEnvKey } from './utils/env.js';

const privateKey = generateIssuerPrivateKey();
await updateEnvKey('ISSUER_PRIVATE_KEY', privateKey);
console.log(`ISSUER_PRIVATE_KEY=${privateKey}`);
console.log('Updated .env with ISSUER_PRIVATE_KEY');
