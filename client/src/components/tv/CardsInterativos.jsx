import { useId, useRef, useState } from 'react'

const PREFERE_MENOS_MOVIMENTO =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * CARDS INTERATIVOS — a mesma ideia do "monitor" da intro, agora para
 * o conteúdo de cada robô: abas (01, 02, 03...) + um painel grande com
 * o item escolhido. Cores = paleta do robô (classes .rb-* no index.css).
 *
 *   ┌ 01 Pronto em 36h ━━━━ ┐  ┌──────────────────────────────┐
 *   ├ 02 Feita p/ converter ┤  │ 01                           │
 *   ├ 03 Rápida no celular  ┤  │ Pronto em até 36h            │
 *   └ 04 Você no controle   ┘  │ Com o briefing completo...   │
 *                              └──────────────────────────────┘
 *
 * TROCA SOZINHO: a barrinha da aba ativa enche (animação CSS); quando
 * termina (onAnimationEnd), passa para o próximo. Assim o tempo, a pausa
 * com o mouse em cima e o "menos movimento" ficam todos no CSS.
 * A pessoa clicou numa aba? Ela assumiu o controle → para de trocar.
 *
 * itens: [{ titulo, texto, rotulo? }]   rotulo = "Hora 0", "Dia 1"...
 * marcador: 'numero' (01, 02) ou 'ponto' (bolinha, para etapas)
 */
export default function CardsInterativos({ itens, marcador = 'numero', duracao = 5600, rotuloLista = 'Itens' }) {
  const [ativo, setAtivo] = useState(0)
  const [auto, setAuto] = useState(!PREFERE_MENOS_MOVIMENTO)
  const [pausado, setPausado] = useState(false)
  const abas = useRef([])
  const id = useId()

  if (!itens?.length) return null
  const item = itens[ativo] ?? itens[0]
  const n = (i) => String(i + 1).padStart(2, '0')

  function escolher(i, foco = false) {
    const alvo = (i + itens.length) % itens.length
    setAtivo(alvo)
    setAuto(false) // a pessoa assumiu o controle
    if (foco) abas.current[alvo]?.focus()
  }

  // teclado (padrão de abas acessíveis): setas, Home e End
  function tecla(e) {
    const mapa = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }
    if (e.key in mapa) {
      e.preventDefault()
      e.stopPropagation() // na TV, ← → trocariam de canal
      escolher(ativo + mapa[e.key], true)
    }
    if (e.key === 'Home') escolher(0, true)
    if (e.key === 'End') escolher(itens.length - 1, true)
  }

  return (
    <div
      className={`grid gap-3 text-left md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)] md:gap-5 ${
        auto ? '' : 'rb-estatico'
      } ${pausado ? 'rb-pausado' : ''}`}
      style={{ '--dur': `${duracao}ms` }}
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
    >
      {/* ---------- abas ----------
          celular: fila de números lado a lado · md+: lista com os títulos */}
      <div role="tablist" aria-label={rotuloLista} aria-orientation="vertical" onKeyDown={tecla} className="flex gap-1.5 md:flex-col md:gap-2">
        {itens.map((it, i) => {
          const sel = i === ativo
          return (
            <button
              key={it.titulo}
              ref={(el) => (abas.current[i] = el)}
              role="tab"
              id={`${id}-aba-${i}`}
              aria-selected={sel}
              aria-controls={`${id}-painel`}
              tabIndex={sel ? 0 : -1}
              onClick={() => escolher(i)}
              // rb-segmento: no celular a aba vira um traço (estilo stories)
              className={`rb-aba ${marcador === 'numero' ? 'rb-segmento' : ''} flex min-h-11 flex-1 items-center justify-center gap-3 rounded-2xl px-3 py-2.5 text-left md:flex-none md:justify-start md:px-5 md:py-3.5`}
            >
              {marcador === 'ponto' ? (
                <span
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={
                    sel
                      ? { background: 'var(--rb-olho)', boxShadow: '0 0 12px var(--rb-olho)' }
                      : { border: '1.5px solid var(--rb-claro-21)' }
                  }
                />
              ) : null /* sem número na aba: ele aparece só no card grande */}
              <span className={`hidden min-w-0 flex-1 md:block ${sel ? 'text-white' : 'text-white/75'}`}>
                {it.rotulo && <span className="tv-accent-text block font-mono text-xs uppercase tracking-widest">{it.rotulo}</span>}
                <span className="block truncate text-lg font-medium">{it.titulo}</span>
              </span>
              {/* barrinha de tempo: ao terminar, vai para o próximo */}
              <span
                aria-hidden
                className="rb-aba-barra"
                onAnimationEnd={() => auto && setAtivo((a) => (a + 1) % itens.length)}
              />
            </button>
          )
        })}
      </div>

      {/* ---------- painel do item escolhido ---------- */}
      <div
        id={`${id}-painel`}
        role="tabpanel"
        aria-labelledby={`${id}-aba-${ativo}`}
        className="rb-painel relative flex min-h-[14rem] flex-col justify-end overflow-hidden rounded-3xl p-6 sm:p-8 md:min-h-[19rem] md:p-9"
      >
        {/* key: item novo → elemento novo → a animação de entrada recomeça */}
        <div key={ativo} className="rb-troca">
          <span aria-hidden className="rb-numero font-display block text-7xl font-bold leading-none tracking-[-0.05em] md:text-9xl">
            {n(ativo)}
          </span>
          {item.rotulo && (
            <span className="tv-accent-text mt-4 block font-mono text-xs uppercase tracking-widest">{item.rotulo}</span>
          )}
          <h3 className="mt-2 text-2xl font-semibold leading-tight tracking-[-0.02em] md:text-4xl">{item.titulo}</h3>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-[var(--rb-claro-13)] md:text-lg">{item.texto}</p>
        </div>

        {/* anterior / próximo (alvos de toque ≥ 44px) */}
        <div className="absolute right-4 top-4 flex gap-1.5 sm:right-6 sm:top-6">
          <button
            onClick={() => escolher(ativo - 1)}
            aria-label="Anterior"
            className="grid h-11 w-11 place-items-center rounded-full bg-black/25 text-white/85 transition hover:bg-black/40 hover:text-white"
          >
            ←
          </button>
          <button
            onClick={() => escolher(ativo + 1)}
            aria-label="Próximo"
            className="grid h-11 w-11 place-items-center rounded-full bg-black/25 text-white/85 transition hover:bg-black/40 hover:text-white"
          >
            →
          </button>
        </div>
      </div>
    </div>
  )
}
