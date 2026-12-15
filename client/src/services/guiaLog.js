/**
 * LOG DO GUIA — a "memória" do que o visitante já fez nesta visita.
 *
 * Os pop-ups do guia NÃO abrem por tempo solto: cada um espera um evento
 * (ex.: "intro:fechada") e confere aqui se faz sentido abrir
 * (ex.: não mostra "toque na TV" para quem já entrou na TV).
 *
 *   registrar('tv:aberta', { robo: 'luma' })   → anota um evento
 *   aconteceu('tv:aberta')                      → true/false
 *   ouvir((evento) => ...)                      → avisa a cada evento novo
 *
 * O log vive na memória da página e é copiado no sessionStorage só para
 * você inspecionar no navegador (DevTools → Application → Session
 * Storage → "shtech:guia-log"). Também sai no Console, com o prefixo [guia].
 *
 * RECARREGOU A PÁGINA? O log começa vazio: este arquivo roda de novo e a
 * primeira coisa que faz é apagar o registro antigo. Assim cada visita
 * (ou F5) refaz a intro e o guia do zero.
 */
const CHAVE = 'shtech:guia-log'

const eventos = []
const ouvintes = new Set()

try {
  sessionStorage.removeItem(CHAVE) // página recarregada → log limpo
} catch {
  // navegação privada antiga pode bloquear o storage: o log segue só na memória
}
console.info('%c[guia]', 'color:#3b6cff;font-weight:bold', 'página carregada, log limpo')

export function registrar(nome, dados) {
  const evento = { nome, dados, t: Math.round(performance.now()) } // t = ms desde que a página abriu
  eventos.push(evento)
  try {
    sessionStorage.setItem(CHAVE, JSON.stringify(eventos))
  } catch {
    /* storage cheio ou bloqueado: sem problema, a memória basta */
  }
  console.info('%c[guia]', 'color:#3b6cff;font-weight:bold', nome, dados ?? '')
  ouvintes.forEach((ouvinte) => ouvinte(evento))
}

export const aconteceu = (nome) => eventos.some((e) => e.nome === nome)

export function ouvir(ouvinte) {
  ouvintes.add(ouvinte)
  return () => ouvintes.delete(ouvinte) // para o useEffect desligar ao sair
}

export const historico = () => [...eventos]
