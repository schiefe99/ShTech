/**
 * PALETA DO ROBÔ — a mesma regra da intro, gerada a partir da cor de
 * cada robô (eyeColor). Usada na TV: cada robô tem a sua tela, e um
 * robô novo criado no admin ganha a paleta dele sozinho, sem ninguém
 * escolher cor por cor.
 *
 * As 3 regras (reels do @jorgedaweb):
 *   1. FIBONACCI EM HSB: a matiz (H) vem da cor do robô; saturação (S)
 *      e brilho (B) só usam números da sequência: 5, 8, 13, 21, 34, 55, 89.
 *      Destaque = matiz + 144 (também Fibonacci) → a cor "oposta".
 *   2. DEGRADÊ DE 4 PONTOS (0/35/70/100%): o meio não fica cinza.
 *   3. 60/30/10: 60% a cor do robô (fundo), 30% neutro (cards),
 *      10% destaque (só o que pede clique).
 *
 * Saída: um objeto de variáveis CSS (--rb-*) para jogar no style de um
 * elemento. Tudo que está dentro dele (classes .rb-* e .tv-* do
 * index.css) passa a usar a paleta daquele robô.
 */

const MARCA_H = 220 // matiz da SHTECH (azul): usada se a cor do robô for cinza

// ---------- conversões de cor ----------
function hexParaHsv(hex) {
  const n = hex.replace('#', '')
  const cheio = n.length === 3 ? [...n].map((c) => c + c).join('') : n
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(cheio.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b)
  let h = 0
  if (d) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
  }
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max }
}

/** hsb(220, 55, 89) → '#6690e3'  (H em graus, S e B de 0 a 100) */
export function hsb(h, s, b) {
  const S = s / 100
  const V = b / 100
  const f = (n) => {
    const k = (n + h / 60) % 6
    return V - V * S * Math.max(0, Math.min(k, 4 - k, 1))
  }
  return '#' + [f(5), f(3), f(1)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('')
}

// contraste (WCAG): 4.5 = mínimo para texto normal
function luminancia(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contraste(a, b) {
  const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

// ---------- a paleta ----------
const cache = new Map()

export function gerarPaleta(corDoRobo = '#3b6cff') {
  if (cache.has(corDoRobo)) return cache.get(corDoRobo)

  const { h, s } = hexParaHsv(corDoRobo)
  const H = s < 0.05 ? MARCA_H : Math.round(h) // cor quase cinza não tem matiz confiável

  // TELA ESCURA (TV e página do serviço): 4 pontos, saturação 89, só o
  // brilho cai. Verde/amarelo são "claros" mesmo escuros: se o branco não
  // tiver contraste 4.5 sobre o 1º ponto, começa um degrau abaixo.
  const brilhos = contraste('#ffffff', hsb(H, 89, 55)) >= 4.5 ? [55, 34, 21, 13] : [34, 21, 13, 8]
  const tela = brilhos.map((b) => hsb(H, 89, b))

  const destaque = hsb(H + 144, 55, 89)
  // texto sobre o destaque: o escuro da matiz ou branco (o que ler melhor)
  const escuro = hsb(H, 89, 13)
  const sobreDestaque = contraste(escuro, destaque) >= contraste('#ffffff', destaque) ? escuro : '#ffffff'

  const paleta = {
    H,
    principal: hsb(H, 55, 89),
    destaque,
    vars: {
      '--rb-olho': corDoRobo, // a cor original (brilho dos olhos, letreiros)
      '--rb-principal': hsb(H, 55, 89),
      '--rb-texto': hsb(H, 89, 55),
      '--rb-fundo': hsb(H, 5, 100),
      '--rb-destaque': destaque,
      '--rb-sobre-destaque': sobreDestaque,
      // tela escura (60%)
      '--rb-tela-0': tela[0],
      '--rb-tela-35': tela[1],
      '--rb-tela-70': tela[2],
      '--rb-tela-100': tela[3],
      // textos claros sobre a tela escura
      '--rb-claro-13': hsb(H, 13, 100),
      '--rb-claro-21': hsb(H, 21, 100),
      '--rb-claro-34': hsb(H, 34, 100),
      // compatibilidade: o que ainda usa --tv-accent continua funcionando
      '--tv-accent': corDoRobo,
    },
  }
  cache.set(corDoRobo, paleta)
  return paleta
}
