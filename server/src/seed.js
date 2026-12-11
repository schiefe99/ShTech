import { pathToFileURL } from 'node:url'
import { all, batch, ensureSchema, getDb, one } from './db.js'
import { baseCharacterRepo, demoRepo, lineRepo, planRepo } from './repositories/index.js'

/**
 * SEED — enche o banco com os dados iniciais.
 *
 * Os seeds são OS MESMOS arquivos do front (client/src/data).
 * Uma fonte só da verdade: front e banco começam iguais.
 *
 *   npm run seed           → APAGA tudo e recarrega do zero
 *   npm run seed:layouts   → só sincroniza os layouts (não apaga nada)
 *   (o servidor roda o seed sozinho se o banco estiver vazio)
 */
import { charactersSeed } from '../../client/src/data/characters.seed.js'
import { demosSeed } from '../../client/src/data/demos.seed.js'
import { plansSeed } from '../../client/src/data/plans.seed.js'

/**
 * Tudo num batch só: ou o banco inteiro é recarregado, ou nada muda.
 * Ordem importa: filhos (falas, demos) apagados antes dos pais, e
 * personagens criados antes das demos que apontam para eles.
 */
export async function seed() {
  const comandos = [
    'DELETE FROM lines',
    'DELETE FROM demos',
    'DELETE FROM characters',
    'DELETE FROM plans',
  ]

  charactersSeed.forEach(({ lines = [], ...c }, i) => {
    comandos.push(baseCharacterRepo.insertStatement({ order: i + 1, ...c }))
    lines.forEach((line, j) => comandos.push(lineRepo.insertStatement({ order: j + 1, ...line, characterId: c.id })))
  })
  demosSeed.forEach((d, i) => comandos.push(demoRepo.insertStatement({ order: i + 1, ...d })))
  plansSeed.forEach((p, i) => comandos.push(planRepo.insertStatement({ order: i + 1, ...p })))

  await batch(comandos)
}

/**
 * SINCRONIZA OS LAYOUTS — deixa o banco com exatamente os layouts de
 * client/src/data/layoutPresets.js, SEM mexer no resto.
 *
 * Diferente do seed() acima, não apaga tudo: suas edições do /admin
 * (preços, textos, outras demos) continuam. É "idempotente": rodar 1 ou
 * 10 vezes dá o mesmo resultado, porque cada layout tem um id fixo
 * (layout-essencial, layout-foto...).
 *
 *   1. remove layouts antigos (layout-* que não existem mais) e a
 *      demo da Mallu, que era um link para o site real
 *   2. cria os layouts que ainda não estão no banco
 *
 * Se você apagar um layout pelo admin, ele volta no próximo start.
 * Para tirar de vez, remova-o de client/src/data/layoutPresets.js.
 */
const REMOVIDAS = ['demo-mallu']

export async function seedLayouts() {
  const layouts = demosSeed.filter((d) => d.url?.startsWith('/layout/'))
  const ids = new Set(layouts.map((d) => d.id))

  // UMA consulta só (cada ida ao Turso custa uma viagem pela internet):
  // traz os layouts e as demos removidas, e o resto é feito aqui no JS
  const noBanco = await all(
    `SELECT id, title FROM demos WHERE id LIKE 'layout-%' OR id IN (${REMOVIDAS.map(() => '?').join(',')})`,
    REMOVIDAS
  )
  const antigas = noBanco.filter((d) => !ids.has(d.id))
  const existentes = new Set(noBanco.map((d) => d.id))
  const novos = layouts.filter((d) => !existentes.has(d.id))

  const comandos = [
    ...antigas.map((d) => ({ sql: 'DELETE FROM demos WHERE id = ?', args: [d.id] })),
    ...novos.map((d) => demoRepo.insertStatement(d)),
  ]
  if (comandos.length) await batch(comandos)

  return { novos: novos.map((d) => d.title), removidos: antigas.map((d) => d.title) }
}

export async function isEmpty() {
  return (await one('SELECT COUNT(*) AS n FROM characters')).n === 0
}

let pronto = null

/**
 * Deixa o banco pronto para uso: tabelas criadas e, se estiver vazio,
 * com o seed. Roda UMA vez por processo (no seu PC, quando a API sobe;
 * na Netlify, no primeiro acesso de cada função acordada).
 */
export function prepareDatabase() {
  pronto ??= (async () => {
    await ensureSchema()
    if (await isEmpty()) {
      await seed()
      console.log('Banco vazio → seed aplicado')
    } else {
      const { novos, removidos } = await seedLayouts()
      if (removidos.length) console.log(`Layouts removidos: ${removidos.join(', ')}`)
      if (novos.length) console.log(`Layouts adicionados: ${novos.join(', ')}`)
    }
  })().catch((err) => {
    pronto = null
    throw err
  })
  return pronto
}

// Rodou "node src/seed.js" direto? Então executa.
// (Se foi importado por outro arquivo, só exporta as funções.)
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  rodarPeloTerminal().catch((err) => {
    console.error(err)
    process.exit(1)
  })
}

async function rodarPeloTerminal() {
  await ensureSchema()
  if (process.argv.includes('--layouts')) {
    const { novos, removidos } = await seedLayouts()
    if (removidos.length) console.log(`✓ Removidos: ${removidos.join(', ')}`)
    console.log(novos.length ? `✓ Layouts adicionados: ${novos.join(', ')}` : '✓ Layouts já estavam no banco')
  } else {
    await seed()
    console.log(`✓ Banco populado: ${charactersSeed.length} personagens, ${demosSeed.length} demos, ${plansSeed.length} planos`)
  }
  ;(await getDb()).close()
}
