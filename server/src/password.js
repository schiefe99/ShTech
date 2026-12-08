import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

/**
 * SENHA — hash e conferência com scrypt (explicação completa em auth.js).
 * Fica num arquivo separado para o "npm run hash-senha" usar sem precisar
 * abrir o banco nem carregar o Express.
 */
const scryptAsync = promisify(scrypt)

// custo do scrypt: N = 2^15 (~50ms por tentativa, ~32 MB de memória)
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, keylen: 64 }
const scryptOpts = (N, r, p) => ({ N, r, p, maxmem: 128 * N * r * 2 })

/** senha em texto → hash para guardar (usado pelo npm run hash-senha) */
export async function hashPassword(senha) {
  const salt = randomBytes(16)
  const hash = await scryptAsync(senha, salt, SCRYPT.keylen, scryptOpts(SCRYPT.N, SCRYPT.r, SCRYPT.p))
  return ['scrypt', SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString('base64'), hash.toString('base64')].join('$')
}

/** confere a senha digitada com o hash guardado */
export async function verifyPassword(senha, guardado) {
  const [alg, N, r, p, saltB64, hashB64] = String(guardado).split('$')
  if (alg !== 'scrypt' || !saltB64 || !hashB64) return false
  const esperado = Buffer.from(hashB64, 'base64')
  const calculado = await scryptAsync(String(senha), Buffer.from(saltB64, 'base64'), esperado.length, scryptOpts(+N, +r, +p))
  // timingSafeEqual: compara SEMPRE no mesmo tempo (não vaza "quantas letras acertou")
  return calculado.length === esperado.length && timingSafeEqual(calculado, esperado)
}
