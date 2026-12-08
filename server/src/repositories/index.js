import { batch, one } from '../db.js'
import { createRepository } from './createRepository.js'

/**
 * Repositórios de cada tabela.
 * demos e plans são "simples": a fábrica resolve quase tudo.
 * characters tem um extra: as FALAS ficam em outra tabela (lines).
 */

const baseDemoRepo = createRepository({
  table: 'demos',
  columns: ['characterId', 'order', 'title', 'niche', 'url', 'thumbnail', 'description', 'features', 'inSubscription', 'accent'],
  json: ['features'],
  bool: ['inSubscription'],
  filterable: ['characterId'],
})

export const planRepo = createRepository({
  table: 'plans',
  columns: ['order', 'type', 'name', 'tagline', 'price', 'pricePrefix', 'period', 'features', 'limits', 'highlight', 'ctaLabel'],
  json: ['features', 'limits'],
  bool: ['highlight'],
  filterable: ['type'],
})

export const lineRepo = createRepository({
  table: 'lines',
  columns: ['characterId', 'order', 'type', 'text', 'placeholder', 'ctaLabel', 'ctaHref'],
  filterable: ['characterId'],
})

export const baseCharacterRepo = createRepository({
  table: 'characters',
  columns: ['name', 'role', 'bodyColor', 'eyeColor', 'shirtColor', 'order', 'tagline', 'intro', 'benefits', 'process'],
  json: ['benefits', 'process'],
})

// ---------- integridade (o papel da FOREIGN KEY) ----------

/**
 * Antes de salvar uma demo, confere se o personagem existe.
 * O erro leva o mesmo código que o SQLite usaria, então o tratador
 * de erros do index.js responde 400 com a mensagem certa.
 */
async function exigePersonagem(characterId) {
  if (characterId === undefined) return
  if (!(await one('SELECT 1 FROM characters WHERE id = ?', [characterId]))) {
    throw Object.assign(new Error('characterId inexistente'), { code: 'SQLITE_CONSTRAINT_FOREIGNKEY' })
  }
}

export const demoRepo = {
  ...baseDemoRepo,
  async create(data) {
    await exigePersonagem(data.characterId)
    return baseDemoRepo.create(data)
  },
  async update(id, patch) {
    await exigePersonagem(patch.characterId)
    return baseDemoRepo.update(id, patch)
  },
}

// ---------- personagem + falas ----------

// junta as falas no objeto, no mesmo formato do seed do front
const withLines = async (c) => c && { ...c, lines: await lineRepo.list({ characterId: c.id }) }

/** comandos que trocam TODAS as falas de um personagem pela lista recebida */
function linesStatements(characterId, lines = []) {
  return [
    { sql: 'DELETE FROM lines WHERE characterId = ?', args: [characterId] },
    ...lines.map((line, i) => lineRepo.insertStatement({ ...line, characterId, order: line.order ?? i + 1 })),
  ]
}

/**
 * batch(): o personagem e as falas vão para o banco JUNTOS.
 * Se a 3ª fala der erro, nada é gravado (o banco nunca fica "pela metade").
 */
export const characterRepo = {
  async list(filter) {
    return Promise.all((await baseCharacterRepo.list(filter)).map(withLines))
  },

  async get(id) {
    return withLines(await baseCharacterRepo.get(id))
  },

  async create(data) {
    const { lines, ...dados } = data
    const st = baseCharacterRepo.insertStatement({ order: await baseCharacterRepo.nextOrder(), ...dados })
    await batch([st, ...linesStatements(st.args.id, lines)])
    return this.get(st.args.id)
  },

  async update(id, patch) {
    const { lines, ...dados } = patch
    const atual = await baseCharacterRepo.get(id)
    if (!atual) return null
    const comandos = [baseCharacterRepo.updateStatement(atual, dados)]
    if (lines) comandos.push(...linesStatements(id, lines)) // só mexe nas falas se vieram
    await batch(comandos)
    return this.get(id)
  },

  /** apaga o personagem e, junto, as falas e demos dele (o antigo CASCADE) */
  async remove(id) {
    const res = await batch([
      { sql: 'DELETE FROM lines WHERE characterId = ?', args: [id] },
      { sql: 'DELETE FROM demos WHERE characterId = ?', args: [id] },
      { sql: 'DELETE FROM characters WHERE id = ?', args: [id] },
    ])
    return res.at(-1).rowsAffected > 0
  },
}
