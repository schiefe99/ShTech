import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { PASSOS } from '../../hooks/useGuia'

/**
 * POP-UP DO GUIA — um cartão azul, sem escurecer a tela (não é modal):
 * a pessoa continua vendo e mexendo nos robôs enquanto lê.
 *
 *   robos    → embaixo, logo acima das setas: mostra a fila dos 4 robôs
 *              (o atual em destaque) e aponta para as setas ← →
 *   tocar-tv → embaixo da TV, seta para CIMA (posição calculada, ver useAbaixoDaTv)
 */
const TOQUE = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
const ORDEM = Object.keys(PASSOS)

const SETA = 34 // espaço entre a base da TV e o cartão, onde fica a seta ↑
const MARGEM = 16
const ESPACO_CHEIO = 190 // abaixo disso o cartão vira a versão compacta (1 linha)
const ALTURA_COMPACTA = 56
// quanto a Home reserva embaixo da TV enquanto este passo está aberto
// (a cena encolhe a TV o mínimo para caber o cartão compacto + seta)
export const RESERVA_GUIA_TV = SETA + ALTURA_COMPACTA + 8
const limitar = (v, min, max) => Math.min(Math.max(v, min), max)

/**
 * "tocar-tv": o cartão fica ABAIXO da TV, com a seta ↑ apontando para ela.
 *
 * tvTela vem da cena 3D (HomeScene projeta a TV ativa na tela, 0..1):
 *   x    → centro da TV na horizontal
 *   base → borda de baixo da TV
 *   topo → borda de cima da TV
 * Com isso o cartão acompanha QUALQUER tela (celular, tablet, notebook,
 * janela redimensionada, celular girado) sem breakpoint fixo:
 *   - centraliza embaixo da TV, mas nunca sai pelas bordas (limitar)
 *   - a seta segue a TV mesmo quando o cartão encosta na borda
 *   - ocupa o lugar do rodapé (a Home esconde as setas ← → enquanto este
 *     passo está aberto; o selo da Netlify continua livre)
 *   - desvia do texto/campo de nome (elementos com data-guia-evitar)
 *   - pouco espaço (celular)? vira um cartão compacto de uma linha
 */
function useAbaixoDaTv(ativo, tvTela, cardRef) {
  const [pos, setPos] = useState(null)
  useLayoutEffect(() => {
    const card = cardRef.current
    const pai = card?.offsetParent // o <main> (tela inteira)
    if (!ativo || !tvTela || !pai) return setPos(null)

    const calcular = () => {
      const caixa = pai.getBoundingClientRect()
      const W = caixa.width
      const H = caixa.height
      const largura = Math.min(320, W - MARGEM * 2)
      const cx = tvTela.x * W
      const left = limitar(cx - largura / 2, MARGEM, W - largura - MARGEM)

      // o rodapé some durante este passo: o cartão pode descer até a BASE
      // dele (que já fica acima do selo da Netlify e da barra do iPhone)
      const rodape = document.querySelector('[data-guia-rodape]')
      // (min: celular deitado com teclado/texto longo pode empurrar o
      // rodapé para fora da tela; o cartão nunca passa da borda visível)
      const limite = Math.min(rodape ? rodape.getBoundingClientRect().bottom - caixa.top : H, H - MARGEM)

      const ideal = tvTela.base * H + SETA // logo abaixo da TV
      // compacto decidido pelo ESPAÇO, não pela altura do cartão:
      // senão encolher → sobra espaço → cresce → encolhe... (loop)
      const compacto = limite - ideal < ESPACO_CHEIO
      const altura = card.offsetHeight
      // sem espaço? sobe o necessário, mas nunca acima da metade da TV
      const meioTv = ((tvTela.topo + tvTela.base) / 2) * H + SETA
      const top = Math.max(Math.min(ideal, limite - altura), meioTv)

      // bateu no texto/campo de nome? (tela deitada: coluna da esquerda)
      // empurra o cartão para a direita dele, se couber
      let x = left
      for (const el of document.querySelectorAll('[data-guia-evitar]')) {
        const r = el.getBoundingClientRect()
        const o = { l: r.left - caixa.left, r: r.right - caixa.left, t: r.top - caixa.top, b: r.bottom - caixa.top }
        const bate = x < o.r && x + largura > o.l && top < o.b && top + altura > o.t
        if (bate && o.r + 12 + largura <= W - MARGEM) x = o.r + 12
      }

      setPos({ left: x, top, largura, compacto, seta: limitar(cx - x, 28, largura - 28) })
    }
    calcular()
    const ro = new ResizeObserver(calcular)
    ro.observe(card)
    ro.observe(pai)
    return () => ro.disconnect()
  }, [ativo, tvTela, cardRef])
  return pos
}

// ---------- "robos": procura um LUGAR LIVRE na tela ----------
// retângulo de um elemento, relativo à caixa do <main>
function relativo(el, caixa) {
  if (!el) return null
  const r = el.getBoundingClientRect()
  if (!r.width || !r.height) return null
  return { l: r.left - caixa.left, t: r.top - caixa.top, r: r.right - caixa.left, b: r.bottom - caixa.top }
}
const bate = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t
const area = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t))
const ALTURA_P1_COMPACTA = 210 // estimativa até medir de verdade

/**
 * "robos": o cartão NUNCA cobre o texto, o campo "Seu nome", o rodapé,
 * o cabeçalho nem o selo da Netlify. Em vez de uma posição fixa por
 * breakpoint (que batia no campo de nome em 5 de 6 telas testadas),
 * testa lugares em ordem e fica com o 1º que estiver livre:
 *   1. embaixo à esquerda, logo acima das setas ← →
 *   2. embaixo, à DIREITA da coluna de texto (desktop)
 *   3. logo ABAIXO do texto (celular em pé)
 *   4. à direita do texto, na altura dele
 * Nenhum cabe? Tenta de novo com o cartão COMPACTO (robôs numa linha só).
 * Tela muito baixa (iPhone SE)? Pede para a Home esconder as setas ← →
 * (onRodape) e usa o espaço delas: no celular o texto já diz "deslize".
 */
function useLugarLivre(ativo, cardRef, onRodape) {
  const [pos, setPos] = useState(null)
  const medidas = useRef({ cheia: 0, compacta: 0, compacto: false })

  useLayoutEffect(() => {
    const card = cardRef.current
    const pai = card?.offsetParent
    if (!ativo || !pai) return setPos(null)

    const calcular = () => {
      const caixa = pai.getBoundingClientRect()
      const W = caixa.width
      const H = caixa.height
      const m = medidas.current
      // guarda a altura REAL de cada versão (cheia/compacta) quando ela está na tela
      if (m.compacto) m.compacta = card.offsetHeight
      else m.cheia = card.offsetHeight

      const texto = relativo(document.querySelector('[data-guia-evitar]'), caixa)
      const rodape = relativo(document.querySelector('[data-guia-rodape]'), caixa)
      const cabeca = relativo(pai.querySelector('header'), caixa)
      // selo "Powered by Netlify": canto de baixo à direita (fora do React)
      const selo = document.documentElement.classList.contains('com-selo') ? { l: W - 210, t: H - 64, r: W, b: H } : null
      const obstaculos = [texto, rodape, cabeca, selo].filter(Boolean)
      const semRodape = [texto, cabeca, selo].filter(Boolean)

      // base máxima: acima das setas (ou até a base delas, se escondidas)
      let piso = (rodape ? rodape.t : H) - 12
      const teto = (cabeca ? cabeca.b : 0) + 12
      const larg = Math.min(384, W - MARGEM * 2)
      const direita = texto ? texto.r + 24 : W
      const largDireita = Math.min(384, W - direita - MARGEM)

      const lugares = (h) =>
        [
          { x: MARGEM, y: piso - h, w: larg },
          texto && { x: direita, y: piso - h, w: largDireita },
          texto && { x: MARGEM, y: texto.b + 12, w: larg },
          texto && { x: direita, y: Math.max(teto, texto.t), w: largDireita },
        ].filter((c) => c && c.w >= 280)
      const caixaDe = (c, h) => ({ l: c.x, t: c.y, r: c.x + c.w, b: c.y + h })
      const cabe = (c, h, obs = obstaculos) => c.y >= teto && c.y + h <= H - MARGEM && !obs.some((o) => bate(caixaDe(c, h), o))

      const hCheia = m.cheia || card.offsetHeight
      let escolha = lugares(hCheia).find((c) => cabe(c, hCheia))
      let compacto = false
      let escondeRodape = false
      if (!escolha) {
        compacto = true
        const h = m.compacta || ALTURA_P1_COMPACTA
        escolha = lugares(h).find((c) => cabe(c, h))
        if (!escolha && rodape) {
          // tela baixa: usa o espaço das setas (a Home as esconde)
          piso = Math.min(rodape.b, H - MARGEM)
          escolha = lugares(h).find((c) => cabe(c, h, semRodape))
          escondeRodape = !!escolha
        }
        escolha ??=
          // último recurso: o lugar que cobre MENOS (o texto pesa 3×)
          lugares(h)
            .map((c) => {
              const r = caixaDe(c, h)
              const custo = obstaculos.reduce((s, o) => s + area(r, o) * (o === texto ? 3 : 1), 0)
              return { ...c, y: Math.max(teto, Math.min(c.y, H - MARGEM - h)), custo }
            })
            .sort((a, b) => a.custo - b.custo)[0]
      }
      m.compacto = compacto
      // só esconde o rodapé se precisar; e não volta a mostrar enquanto
      // o pop-up estiver aberto (evita pisca-pisca ao medir de novo)
      if (escondeRodape) m.escondeRodape = true
      onRodape?.(!!m.escondeRodape)
      setPos({ left: escolha.x, top: escolha.y, largura: escolha.w, compacto })
    }

    calcular()
    const ro = new ResizeObserver(calcular)
    ro.observe(card)
    ro.observe(pai)
    // o texto do robô "digita" e o campo de nome aparece depois: observa também
    const texto = document.querySelector('[data-guia-evitar]')
    if (texto) ro.observe(texto)
    return () => {
      ro.disconnect()
      onRodape?.(false) // pop-up fechou: as setas voltam
    }
  }, [ativo, cardRef, onRodape])
  return pos
}

export default function GuiaPopup({ id, characters, activeIndex, tvTela, onEntendi, onProximo, onPular, onRodape }) {
  const cardRef = useRef(null)
  const naTv = id === 'tocar-tv'
  const pos = useAbaixoDaTv(naTv, tvTela, cardRef)
  const lugar = useLugarLivre(id === 'robos', cardRef, onRodape)
  const compacto = naTv ? pos?.compacto : lugar?.compacto
  const calculado = naTv ? pos : lugar
  const tvCompacto = naTv && compacto // cartão de UMA linha (só no "tocar-tv")

  // Esc fecha como "Entendi" (teclado)
  useEffect(() => {
    const tecla = (e) => e.key === 'Escape' && onEntendi()
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [onEntendi])

  const passo = ORDEM.indexOf(id) + 1
  const ultimo = passo === ORDEM.length

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-labelledby={`guia-${id}`}
      ref={cardRef}
      className={`tv-rise pointer-events-auto absolute z-30 ${
        calculado
          ? '' // posição calculada (style abaixo)
          : // antes de medir: fica invisível no trilho do rodapé, só para
            // o navegador calcular a altura do cartão
            'invisible inset-x-4 bottom-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--selo)+3.75rem)] sm:inset-x-auto sm:left-8 sm:w-[24rem] md:left-10'
      }`}
      style={calculado ? { left: calculado.left, top: calculado.top, width: calculado.largura } : undefined}
    >
      {naTv && pos && (
        // seta ↑ sempre no x da TV (mesmo se o cartão encostou na borda)
        <span
          aria-hidden
          className="guia-seta absolute -top-9 -translate-x-1/2 text-3xl leading-none text-[var(--fib-destaque)] drop-shadow-[0_2px_6px_rgba(6,22,54,0.35)]"
          style={{ left: pos.seta }}
        >
          ↑
        </span>
      )}

      <div
        className={`guia-card ${
          naTv
            ? tvCompacto
              ? 'flex items-center justify-between gap-3 rounded-2xl py-2.5 pl-4 pr-2.5'
              : 'rounded-3xl p-4'
            : compacto
              ? 'rounded-2xl p-4'
              : 'rounded-3xl p-5'
        }`}
      >
        {!tvCompacto && (
          <p className="font-mono text-xs text-[var(--fib-claro-21)]">
            {passo} de {ORDEM.length}
          </p>
        )}

        {id === 'robos' && (
          <>
            <h2 id="guia-robos" className="mt-1 text-xl font-semibold leading-tight">
              Cada robô é um serviço
            </h2>
            <p className="mt-1.5 text-sm leading-snug text-[var(--fib-claro-13)]">
              São {characters.length}, em fila. {TOQUE ? 'Deslize para o lado' : 'Use as setas ← →'} para trocar de robô.
            </p>
            {/* a "disposição": a fila dos robôs, com o que está na tela em destaque */}
            {/* compacto (pouco espaço): os 4 numa linha, só o nome */}
            <ol className={`mt-3 grid gap-1.5 ${compacto ? 'grid-cols-4' : 'grid-cols-2'}`}>
              {characters.map((c, i) => (
                <li
                  key={c.id}
                  aria-current={i === activeIndex ? 'true' : undefined}
                  className={`rounded-xl px-2.5 py-2 text-xs leading-tight transition ${compacto ? 'text-center' : ''} ${
                    i === activeIndex ? 'bg-[var(--fib-fundo)] text-[var(--fib-texto)]' : 'bg-white/10 text-[var(--fib-claro-13)]'
                  }`}
                >
                  <span className="block font-semibold">{c.name}</span>
                  {!compacto && <span className="block opacity-80">{c.role}</span>}
                </li>
              ))}
            </ol>
          </>
        )}

        {naTv && (
          <>
            <h2 id="guia-tocar-tv" className={`font-semibold leading-tight ${compacto ? 'text-base' : 'mt-1 text-lg sm:text-xl'}`}>
              {TOQUE ? 'Toque na TV para entrar' : 'Clique na TV para entrar'}
            </h2>
            {!compacto && (
              <p className="mt-1.5 text-sm leading-snug text-[var(--fib-claro-13)]">Lá dentro tem exemplos, preços e o WhatsApp.</p>
            )}
          </>
        )}

        <div className={`flex items-center ${tvCompacto ? 'shrink-0' : compacto ? 'mt-3' : 'mt-4'} ${ultimo ? 'justify-end' : 'justify-between'}`}>
          {/* no último passo "Pular" não faz sentido: "Entendi" já encerra */}
          {!ultimo && (
            <button onClick={onPular} className="-ml-2 rounded-full px-2 py-2 text-sm text-[var(--fib-claro-21)] hover:text-white">
              Pular guia
            </button>
          )}
          <div className="flex items-center gap-2">
            {/* "Entendi" só tira o pop-up; "Próximo" abre o cartão seguinte */}
            <button
              onClick={onEntendi}
              className={`h-10 rounded-full px-5 text-sm font-semibold transition active:scale-[0.97] ${
                ultimo
                  ? 'bg-[var(--fib-destaque)] text-[var(--fib-azul-34)] hover:brightness-105'
                  : 'border border-white/40 text-white hover:bg-white/10'
              }`}
            >
              Entendi
            </button>
            {!ultimo && (
              <button
                onClick={onProximo}
                className="h-10 rounded-full bg-[var(--fib-destaque)] px-5 text-sm font-semibold text-[var(--fib-azul-34)] transition hover:brightness-105 active:scale-[0.97]"
              >
                Próximo →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
