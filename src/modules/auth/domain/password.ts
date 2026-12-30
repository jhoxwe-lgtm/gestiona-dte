import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'

const SCRYPT_N = 16384
const SCRYPT_R = 8
const SCRYPT_P = 1
const KEY_LENGTH = 64
const SALT_BYTES = 16

// Hash fijo precomputado de longitud estándar para mitigar enumeración de usuarios por timing
const DUMMY_HASH =
  'scrypt$00112233445566778899aabbccddeeff$' + '00'.repeat(KEY_LENGTH)

function deriveKey(password: string, saltHex: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      Buffer.from(saltHex, 'hex'),
      KEY_LENGTH,
      { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P },
      (err, derivedKey) => {
        if (err) {
          reject(err)
          return
        }
        resolve(derivedKey)
      }
    )
  })
}

/**
 * Genera un hash seguro usando scrypt con sal aleatoria de 16 bytes.
 * Formato: `scrypt$<saltHex>$<hashHex>`
 */
export async function hashPassword(plainPassword: string): Promise<string> {
  const saltHex = randomBytes(SALT_BYTES).toString('hex')
  const derived = await deriveKey(plainPassword, saltHex)
  return `scrypt$${saltHex}$${derived.toString('hex')}`
}

/**
 * Verifica una contraseña en texto plano contra un hash `scrypt$<salt>$<hash>`
 * usando comparación en tiempo constante.
 */
export async function verifyPassword(
  plainPassword: string,
  storedHash: string
): Promise<boolean> {
  const parts = storedHash.split('$')
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false
  }

  const [, saltHex, expectedHex] = parts
  if (!saltHex || !expectedHex) {
    return false
  }

  const expectedBuffer = Buffer.from(expectedHex, 'hex')
  if (expectedBuffer.length !== KEY_LENGTH) {
    return false
  }

  const derived = await deriveKey(plainPassword, saltHex)
  return timingSafeEqual(derived, expectedBuffer)
}

/**
 * Ejecuta una derivación scrypt equivalente para evitar diferencias observables
 * de tiempo cuando el usuario no existe.
 */
export async function verifyDummyPassword(plainPassword: string): Promise<void> {
  await verifyPassword(plainPassword, DUMMY_HASH)
}
