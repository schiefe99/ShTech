import './config.js' // carrega o .env antes de ler as variáveis
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * DB — a conexão com o banco.
 *
 * O banco continua sendo SQLite, mas agora pelo cliente do Turso
 * (@libsql/client), que fala com dois "lugares":
 *
 *   No seu PC   → arquivo server/shtech.db (como antes)
 *   Em produção → banco na nuvem do Turso (TURSO_DATABASE_URL)
 *
 * Por que mudou? Na Netlify a API roda como FUNÇÃO: liga, responde e
 * desliga. Não existe um disco que guarde um arquivo entre um acesso e
 * outro, então o banco precisa morar fora (no Turso).
 *
 * DIFERENÇA IMPORTANTE: o better-sqlite3 era SÍNCRONO; o Turso é
 * ASSÍNCRONO (a consulta pode ir pela internet). Por isso agora tudo
 * que fala com o banco usa async/await.
 */
// pasta deste arquivo. No seu PC o código roda como módulo ES (import.meta);
// na Netlify ele é convertido para CommonJS, onde a pasta vem em __dirname.
const PASTA = typeof __dirname !== 'undefined' ? __dirname : path.dirname(fileURLToPath(import.meta.url))

const DB_PATH = process.env.DB_PATH ?? path.join(PASTA, '..', 'shtech.db')
const url = process.env.TURSO_DATABASE_URL || `file:${DB_PATH}`

/**
 * A conexão é aberta no PRIMEIRO uso (e reaproveitada depois).
 * Arquivo local → cliente completo, que lê arquivo.
 * Nuvem → cliente "web", que usa só fetch: mais leve para a função.
 */
let conexao = null
export function getDb() {
  conexao ??= (url.startsWith('file:') ? import('@libsql/client') : import('@libsql/client/web')).then(({ createClient }) =>
    createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN })
  )
  return conexao
}

// ---------- atalhos para não repetir em todo lugar ----------

/** linhas do resultado → objetos JS comuns ({ id: 'luma', name: 'LUMA' }) */
const toObjects = (rs) => rs.rows.map((row) => Object.fromEntries(rs.columns.map((c, i) => [c, row[i]])))

/** SELECT que devolve várias linhas */
export async function all(sql, args = []) {
  const db = await getDb()
  return toObjects(await db.execute({ sql, args }))
}

/** SELECT que devolve uma linha (ou null) */
export async function one(sql, args = []) {
  return (await all(sql, args))[0] ?? null
}

/** INSERT / UPDATE / DELETE → quantas linhas mudaram */
export async function run(sql, args = []) {
  const db = await getDb()
  return (await db.execute({ sql, args })).rowsAffected
}

/**
 * Vários comandos JUNTOS: ou todos acontecem, ou nenhum (transação).
 * É o substituto do db.transaction() do better-sqlite3.
 */
export async function batch(statements) {
  const db = await getDb()
  return db.batch(statements, 'write')
}

// ---------- schema + migrações ----------

/**
 * MIGRAÇÕES — mudanças num banco que JÁ EXISTE.
 * "CREATE TABLE IF NOT EXISTS" não altera tabelas antigas, então
 * coluna nova precisa de ALTER TABLE. Confere as colunas atuais e
 * adiciona só as que faltam (pode rodar quantas vezes quiser).
 */
async function addColumnIfMissing(table, column, type) {
  const colunas = await all(`PRAGMA table_info(${table})`)
  if (!colunas.some((c) => c.name === column)) {
    await run(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`)
    console.log(`Migração: coluna ${table}.${column} criada`)
  }
}

let pronto = null

/**
 * Cria as tabelas (se faltarem) UMA vez por processo.
 * Na Netlify cada "função acordada" roda isto no primeiro acesso.
 * Guardamos a Promise: chamadas ao mesmo tempo esperam a mesma.
 */
export function ensureSchema() {
  pronto ??= (async () => {
    const db = await getDb()
    await db.executeMultiple(readFileSync(path.join(PASTA, 'schema.sql'), 'utf8'))
    await addColumnIfMissing('characters', 'process', 'TEXT')
  })().catch((err) => {
    pronto = null // deu erro (ex.: internet caiu)? tenta de novo no próximo acesso
    throw err
  })
  return pronto
}
