import type { ScryptOptions } from 'node:crypto';
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import type { PasswordHasher } from '@zk-credential/core/src/application/index.js';

/** `util.promisify` cannot pick a single overload of `crypto.scrypt`; this pins the one that takes options. */
const scrypt = (password: string, salt: Buffer, keyLength: number, options: ScryptOptions): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    scryptCallback(password, salt, keyLength, options, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });

/** scrypt cost parameters (OWASP-recommended floor for interactive logins as of 2023). */
const N = 2 ** 17;
const R = 8;
const P = 1;
const KEY_LENGTH = 64;
const SALT_BYTES = 16;
/** N=2^17 needs more than Node's 32 MB default; this is comfortably above the ~128 MB scrypt itself needs. */
const MAX_MEMORY_BYTES = 256 * 1024 * 1024;

interface ScryptParams {
  readonly n: number;
  readonly r: number;
  readonly p: number;
}

const derive = (password: string, salt: Buffer, params: ScryptParams, keyLength: number): Promise<Buffer> =>
  scrypt(password, salt, keyLength, { N: params.n, r: params.r, p: params.p, maxmem: MAX_MEMORY_BYTES });

/** Encoded as `scrypt$N$r$p$saltHex$hashHex`, so cost parameters can change later without breaking old hashes. */
const encode = (params: ScryptParams, salt: Buffer, hash: Buffer): string =>
  `scrypt$${params.n}$${params.r}$${params.p}$${salt.toString('hex')}$${hash.toString('hex')}`;

interface DecodedHash extends ScryptParams {
  readonly salt: Buffer;
  readonly hash: Buffer;
}

const decode = (encoded: string): DecodedHash | undefined => {
  const parts = encoded.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return;
  const [, n, r, p, salt, hash] = parts as [string, string, string, string, string, string];
  if (!(/^\d+$/.test(n) && /^\d+$/.test(r) && /^\d+$/.test(p))) return;
  return { n: Number(n), r: Number(r), p: Number(p), salt: Buffer.from(salt, 'hex'), hash: Buffer.from(hash, 'hex') };
};

/** Fixed dummy hash so an unknown username still pays the scrypt cost, reducing the timing signal available for username enumeration. */
const DUMMY_HASH = encode({ n: N, r: R, p: P }, Buffer.alloc(SALT_BYTES, 1), Buffer.alloc(KEY_LENGTH, 1));

export const createScryptPasswordHasher = (): PasswordHasher => ({
  hash: async (password) => {
    const salt = randomBytes(SALT_BYTES);
    const hash = await derive(password, salt, { n: N, r: R, p: P }, KEY_LENGTH);
    return encode({ n: N, r: R, p: P }, salt, hash);
  },
  verify: async (password, storedHash) => {
    const decoded = decode(storedHash ?? DUMMY_HASH);
    if (!decoded) return false;
    const candidate = await derive(password, decoded.salt, decoded, decoded.hash.length);
    const matches = candidate.length === decoded.hash.length && timingSafeEqual(candidate, decoded.hash);
    // A real-but-wrong hash for an unknown username must still report "no match".
    return storedHash !== undefined && matches;
  },
});
