import { randomBytes } from 'node:crypto';
import { updateEnvKey } from './utils/env.js';

const secret = randomBytes(32).toString('hex');
await updateEnvKey('ZK_JWT_SECRET', secret);
console.log(`ZK_JWT_SECRET=${secret}`);
console.log('Updated .env with ZK_JWT_SECRET');
