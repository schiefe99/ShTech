import { createHmac, timingSafeEqual } from 'node:crypto'
import { Router } from 'express'
import { config } from './config.js'
import { one, run } from './db.js'
import { verifyPassword } from './password.js'

/**
 * AUTENTICAÇÃO DO ADMIN
 *
 * 1. SENHA → nunca guardamos a senha, só o HASH dela (scrypt).
 *    Hash é uma "impressão digital" de mão única: dá para conferir se
 *    a senha digitada bate, mas não dá para voltar do hash para a senha.
 *    O SALT (bytes aleatórios) faz duas senhas iguais virarem hashes
 *    diferentes, e o scrypt é LENTO de propósito: testar milhões de
 *    senhas por força bruta fica caro demais.
 *
 *    Formato guardado:  scrypt$N$r$p$<salt>$<hash>   (base64)
 *
 * 2. TOKEN → depois do login, o servidor entrega um token ASSINADO
 *    (HMAC-SHA256 com o SESSION_SECRET). O front manda esse token em
 *    toda requisição que grava dados:  Authorization: Bearer <token>
 *    Se alguém alterar o token, a assinatura não bate e ele é recusado.
 */

// hashPassword e verifyPassword moram em password.js
export { hashPassword, verifyPassword } from './password.js'

// ---------- token assinado ----------

const b64url = (buf) => Buffer.from(buf).toString('base64url')
const sign = (data) => createHmac('sha256', config.sessionSecret).update(data).digest('base64url')

export function createToken() {
  const payload = b64url(JSON.stringify({ sub: 'admin', exp: Date.now() + config.sessionHours * 3600_000 }))
  return `${payload}.${sign(payload)}`
}

export function verifyToken(token) {
  if (!token || !config.sessionSecret) return false
  const [payload, assinatura] = String(token).split('.')
  if (!payload || !assinatura) return false
  const a = Buffer.from(assinatura)
  const b = Buffer.from(sign(payload))
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false
  try {
    const { sub, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString())
    return sub === 'admin' && Date.now() < exp
  } catch {
    return false
  }
}

/** middleware: só deixa passar quem mandou um token válido */
export function requireAdmin(req, res, next) {
  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (verifyToken(token)) return next()
  res.status(401).json({ error: 'Faça login no admin para continuar' })
}

// ---------- limite de tentativas (contra força bruta) ----------

/**
 * Guarda, por IP, quantas vezes a senha foi errada. Depois de MAX erros
 * em JANELA minutos, o IP fica bloqueado até a janela passar.
 *
 * Fica no BANCO (tabela login_attempts), não na memória: na Netlify cada
 * acesso pode cair numa cópia diferente da função, e uma contagem em
 * memória zeraria a cada cópia (o bloqueio não funcionaria).
 */
const MAX_ERROS = 5
const JANELA_MS = 15 * 60_000

/** minutos que faltam de bloqueio (0 = liberado) */
async function bloqueado(ip) {
  const t = await one('SELECT erros, desde FROM login_attempts WHERE ip = ?', [ip])
  if (!t) return 0
  if (Date.now() - t.desde > JANELA_MS) {
    await run('DELETE FROM login_attempts WHERE ip = ?', [ip])
    return 0
  }
  return t.erros >= MAX_ERROS ? Math.ceil((t.desde + JANELA_MS - Date.now()) / 60_000) : 0
}

/** soma 1 erro (cria a linha na 1ª vez: "upsert") */
function registraErro(ip) {
  return run(
    `INSERT INTO login_attempts (ip, erros, desde) VALUES (?, 1, ?)
     ON CONFLICT(ip) DO UPDATE SET erros = erros + 1`,
    [ip, Date.now()]
  )
}

/**
 * IP real do visitante. Na Netlify ele vem num cabeçalho próprio, que o
 * visitante não consegue falsificar; no seu PC, vem do Express.
 */
const ipDe = (req) => req.get('x-nf-client-connection-ip') || req.ip || 'desconhecido'

// ---------- rotas /api/auth ----------

export const authRouter = Router()

authRouter.post('/login', async (req, res) => {
  const ip = ipDe(req)
  const minutos = await bloqueado(ip)
  if (minutos) {
    res.set('Retry-After', String(minutos * 60))
    return res.status(429).json({ error: `Muitas tentativas. Tente de novo em ${minutos} min.` })
  }

  if (!config.adminPasswordHash || !config.sessionSecret) {
    return res.status(503).json({ error: 'Login desativado: configure ADMIN_PASSWORD_HASH e SESSION_SECRET' })
  }

  const senha = req.body?.password
  if (typeof senha !== 'string' || senha.length === 0 || senha.length > 200) {
    return res.status(400).json({ error: 'Informe a senha' })
  }

  if (!(await verifyPassword(senha, config.adminPasswordHash))) {
    await registraErro(ip)
    // mensagem genérica de propósito: não dá pistas para quem está chutando
    return res.status(401).json({ error: 'Senha incorreta' })
  }

  await run('DELETE FROM login_attempts WHERE ip = ?', [ip])
  res.json({ token: createToken(), expiresInHours: config.sessionHours })
})

// o front usa para saber se o token salvo ainda vale
authRouter.get('/me', requireAdmin, (req, res) => res.json({ ok: true }))
