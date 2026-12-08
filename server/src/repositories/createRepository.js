import { randomUUID } from 'node:crypto'
import { all, one, run } from '../db.js'

/**
 * FÁBRICA DE REPOSITÓRIOS — o "par" do createLocalService do front.
 *
 * Repositório = a única camada que escreve SQL (o "model"). As rotas
 * (o "controller") pedem "lista as demos do luma" e não sabem nada de
 * SELECT/WHERE.
 *
 *   const demoRepo = createRepository({
 *     table: 'demos',
 *     columns: ['characterId', 'order', 'title', ...],
 *     json: ['features'],          // guardados como texto JSON
 *     bool: ['inSubscription'],    // guardados como 0/1
 *     filterable: ['characterId'], // campos aceitos em ?filtro=
 *   })
 *
 * Tudo aqui é ASYNC: o banco pode estar na nuvem (Turso), então cada
 * consulta devolve uma Promise →  const demo = await demoRepo.get('x')
 *
 * SEGURANÇA: valores SEMPRE entram por parâmetro (:campo), nunca
 * colados na string do SQL → protege contra SQL injection.
 * Nomes de coluna vêm só da lista `columns` (nunca do usuário).
 */
export function createRepository({ table, columns, json = [], bool = [], filterable = [] }) {
  const allColumns = ['id', ...columns]
  const quote = (c) => `"${c}"`

  // ---------- conversões objeto JS ↔ linha do banco ----------

  // JS → banco: undefined vira NULL, listas viram JSON, booleanos viram 1/0
  function toRow(obj) {
    const row = {}
    for (const c of allColumns) {
      let v = obj[c]
      if (bool.includes(c)) v = v ? 1 : 0 // ausente/null = false
      else if (v === undefined) v = null
      else if (json.includes(c) && v !== null) v = JSON.stringify(v)
      row[c] = v
    }
    return row
  }

  // banco → JS: o caminho inverso
  function fromRow(row) {
    if (!row) return null
    const obj = { ...row }
    for (const c of json) obj[c] = row[c] ? JSON.parse(row[c]) : []
    for (const c of bool) obj[c] = Boolean(row[c])
    return obj
  }

  // ---------- SQL montado uma vez (só com nomes de coluna fixos) ----------

  const sql = {
    insert: `INSERT INTO ${table} (${allColumns.map(quote).join(', ')})
             VALUES (${allColumns.map((c) => ':' + c).join(', ')})`,
    update: `UPDATE ${table} SET ${columns.map((c) => `${quote(c)} = :${c}`).join(', ')} WHERE id = :id`,
  }

  return {
    /** list({ characterId: 'luma' }) → só os campos de `filterable` valem */
    async list(filter = {}) {
      const fields = Object.keys(filter).filter((f) => filterable.includes(f))
      const where = fields.length ? 'WHERE ' + fields.map((f) => `${quote(f)} = :${f}`).join(' AND ') : ''
      const args = Object.fromEntries(fields.map((f) => [f, filter[f]]))
      const rows = await all(`SELECT * FROM ${table} ${where} ORDER BY "order", rowid`, args)
      return rows.map(fromRow)
    },

    async get(id) {
      return fromRow(await one(`SELECT * FROM ${table} WHERE id = ?`, [id]))
    },

    /** próximo número da ordem (último + 1) */
    async nextOrder() {
      return (await one(`SELECT COALESCE(MAX("order"), 0) + 1 AS n FROM ${table}`)).n
    },

    /**
     * Monta o comando de INSERT sem executar. Serve para juntar vários
     * comandos numa transação (ver characterRepo e seed).
     */
    insertStatement(data) {
      return { sql: sql.insert, args: toRow({ ...data, id: data.id || randomUUID() }) }
    },

    async create(data) {
      const st = this.insertStatement({ order: await this.nextOrder(), ...data })
      await run(st.sql, st.args)
      return this.get(st.args.id)
    },

    /** atualização PARCIAL: junta o que existe com o que chegou */
    updateStatement(atual, patch) {
      return { sql: sql.update, args: toRow({ ...atual, ...patch, id: atual.id }) }
    },

    async update(id, patch) {
      const atual = await this.get(id)
      if (!atual) return null
      const st = this.updateStatement(atual, patch)
      await run(st.sql, st.args)
      return this.get(id)
    },

    /** true se apagou, false se não existia */
    async remove(id) {
      return (await run(`DELETE FROM ${table} WHERE id = ?`, [id])) > 0
    },
  }
}
