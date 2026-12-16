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

export default function GuiaPopup({ id, characters, activeIndex, tvTela, onEntendi, onProximo, onPular }) {
  const cardRef = useRef(null)
  const naTv = id === 'tocar-tv'
  const pos = useAbaixoDaTv(naTv, tvTela, cardRef)
  const compacto = naTv && pos?.compacto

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
        naTv && pos
          ? '' // posição calculada (style abaixo)
          : // "robos" (e o tocar-tv antes do 3D medir): trilho do rodapé,
            // acima das setas ← → e do selo da Netlify
            `inset-x-4 bottom-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--selo)+3.75rem)] sm:inset-x-auto sm:left-8 sm:w-[24rem] md:left-10 lg:bottom-[5.75rem] ${
              naTv ? 'invisible' : ''
            }`
      }`}
      style={naTv && pos ? { left: pos.left, top: pos.top, width: pos.largura } : undefined}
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
          naTv ? (compacto ? 'flex items-center justify-between gap-3 rounded-2xl py-2.5 pl-4 pr-2.5' : 'rounded-3xl p-4') : 'rounded-3xl p-5'
        }`}
      >
        {!compacto && (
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
            <ol className="mt-3 grid grid-cols-2 gap-1.5">
              {characters.map((c, i) => (
                <li
                  key={c.id}
                  aria-current={i === activeIndex ? 'true' : undefined}
                  className={`rounded-xl px-2.5 py-2 text-xs leading-tight transition ${
                    i === activeIndex ? 'bg-[var(--fib-fundo)] text-[var(--fib-texto)]' : 'bg-white/10 text-[var(--fib-claro-13)]'
                  }`}
                >
                  <span className="block font-semibold">{c.name}</span>
                  <span className="block opacity-80">{c.role}</span>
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

        <div className={`flex items-center ${compacto ? 'shrink-0' : 'mt-4'} ${ultimo ? 'justify-end' : 'justify-between'}`}>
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
