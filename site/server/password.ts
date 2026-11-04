/**
 * Password hashing with scrypt (N=16384, r=8, p=1, 64-byte key, 16-byte salt).
 * The stored hash carries its parameters ("scrypt:N:r:p:<base64 key>") so they
 * can be raised later without invalidating existing accounts.
 */
import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto'

const KEY_LEN = 64
const SALT_LEN = 16
const PARAMS = { N: 16384, r: 8, p: 1 } as const

function derive(password: string, salt: Buffer, opts: ScryptOptions, keyLen: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password.normalize('NFC'), salt, keyLen, { ...opts, maxmem: 64 * 1024 * 1024 }, (err, key) => {
      if (err) reject(err)
      else resolve(key)
    })
  })
}

export interface PasswordHash {
  hash: string
  salt: string
}

export async function hashPassword(password: string): Promise<PasswordHash> {
  const salt = randomBytes(SALT_LEN)
  const key = await derive(password, salt, PARAMS, KEY_LEN)
  return {
    hash: `scrypt:${PARAMS.N}:${PARAMS.r}:${PARAMS.p}:${key.toString('base64')}`,
    salt: salt.toString('base64'),
  }
}

export async function verifyPassword(password: string, stored: PasswordHash): Promise<boolean> {
  const parts = stored.hash.split(':')
  if (parts.length !== 5 || parts[0] !== 'scrypt') return false
  const [N, r, p] = parts.slice(1, 4).map(Number)
  const expected = Buffer.from(parts[4] ?? '', 'base64')
  if (!Number.isSafeInteger(N) || !Number.isSafeInteger(r) || !Number.isSafeInteger(p) || expected.length === 0) return false
  const key = await derive(password, Buffer.from(stored.salt, 'base64'), { N, r, p }, expected.length)
  return timingSafeEqual(key, expected)
}

/**
 * Burns the same CPU time as a real verification. Used for unknown usernames so
 * response timing doesn't reveal whether an account exists.
 */
let dummy: Promise<PasswordHash> | undefined
function dummyHash(): Promise<PasswordHash> {
  dummy ??= hashPassword('tangent-dummy-password')
  return dummy
}

export async function dummyVerify(password: string): Promise<void> {
  await verifyPassword(password, await dummyHash())
}

/** Precompute the dummy hash so even the first unknown-username login takes normal time. */
export function warmUpDummyHash(): void {
  void dummyHash()
}
