import { config, checkConfig } from './config.js' // 1º: carrega o .env
import express from 'express'
import cors from 'cors'
import { characterRepo, demoRepo, planRepo } from './repositories/index.js'
import { createCrudRouter } from './routes/createCrudRouter.js'
import { prepareDatabase, seed } from './seed.js'
import { authRouter, requireAdmin } from './auth.js'
import { securityHeaders, rules } from './security.js'

/**
 * APP — a API inteira, SEM ligar servidor.
 *
 * Quem usa este app:
 *   index.js  → no seu PC: liga um servidor na porta 3001 (app.listen)
 *   lambda.js → na Netlify: vira uma função que acorda a cada acesso
 *
 * Caminho de uma requisição:
 *   front (fetch) → segurança (CORS, cabeçalhos) → banco pronto?
 *   → rota (login? valida) → repositório (SQL) → Turso/SQLite → JSON
 */
checkConfig() // em produção, configuração insegura = não funciona

export const app = express()

// não anuncia "X-Powered-By: Express" (menos pista para quem ataca)
app.disable('x-powered-by')

// atrás de um proxy (Netlify): req.ip passa a ser o IP real do visitante
app.set('trust proxy', 1)

app.use(securityHeaders)

// CORS: só os endereços em CORS_ORIGIN podem chamar a API de OUTRO site.
// Na Netlify o site e a API têm o mesmo endereço, então o CORS quase
// não entra em jogo; ele continua aqui para barrar sites de terceiros.
app.use(
  cors({
    origin: config.corsOrigins,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  })
)

// transforma o corpo JSON em objeto (req.body); acima de 100 kb é recusado
app.use(express.json({ limit: '100kb' }))

// log simples: mostra cada requisição (no terminal ou nos logs da Netlify)
app.use((req, res, next) => {
  const inicio = Date.now()
  res.on('finish', () => console.log(`${req.method} ${req.originalUrl} → ${res.statusCode} (${Date.now() - inicio}ms)`))
  next()
})

// ---------- rotas da API ----------
const api = express.Router()

api.get('/health', (req, res) => res.json({ ok: true }))

// antes de qualquer rota que usa o banco: tabelas criadas e seed aplicado
// (roda só no 1º acesso; os seguintes já encontram tudo pronto)
api.use(async (req, res, next) => {
  await prepareDatabase()
  next()
})

api.use('/auth', authRouter)

api.use('/characters', createCrudRouter(characterRepo, { required: ['name', 'role', 'eyeColor'], rule: rules.characters }))
api.use('/demos', createCrudRouter(demoRepo, { required: ['characterId', 'title'], rule: rules.demos }))
api.use('/plans', createCrudRouter(planRepo, { required: ['name', 'type'], rule: rules.plans }))

// volta tudo para o seed: só com login, e em produção só se ALLOW_RESET=true
api.post('/reset', requireAdmin, async (req, res) => {
  if (config.isProd && !config.allowReset) {
    return res.status(403).json({ error: 'Reset desativado em produção (ALLOW_RESET=true para liberar)' })
  }
  await seed()
  res.json({ ok: true })
})

// a API responde em /api/... (no seu PC e no site) e no caminho interno
// que a Netlify usa para chamar a função (/.netlify/functions/api/...)
app.use(['/api', '/.netlify/functions/api'], api)

// ---------- erros ----------

// nenhuma rota respondeu
app.use((req, res) => res.status(404).json({ error: 'Rota não encontrada' }))

// qualquer erro lançado nas rotas cai aqui (Express 5 pega até de async)
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido' })
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Conteúdo grande demais' })
  // erros de regra do banco viram 400 com mensagem legível
  if (err.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
    return res.status(400).json({ error: 'Referência inválida: o personagem (characterId) não existe' })
  }
  if (err.code?.startsWith('SQLITE_CONSTRAINT')) {
    // em produção não mostra detalhes do banco para o visitante
    return res.status(400).json({ error: config.isProd ? 'Dado inválido' : `Dado inválido: ${err.message}` })
  }
  console.error(err)
  res.status(500).json({ error: 'Erro interno do servidor' })
})
