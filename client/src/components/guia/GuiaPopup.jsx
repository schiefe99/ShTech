import { useEffect } from 'react'
import { PASSOS } from '../../hooks/useGuia'

/**
 * POP-UP DO GUIA — um cartão azul, sem escurecer a tela (não é modal):
 * a pessoa continua vendo e mexendo nos robôs enquanto lê.
 *
 * Os dois passos usam o MESMO lugar (embaixo, logo acima das setas),
 * então um sai e o outro entra no mesmo ponto, sem "pular" pela tela.
 *   robos    → mostra a fila dos 4 robôs (o atual em destaque) e aponta
 *              para as setas ← →
 *   tocar-tv → seta para CIMA, apontando a TV do robô
 */
const TOQUE = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
const ORDEM = Object.keys(PASSOS)

/**
 * topoLivre: onde o texto da Home termina (0 a 1, medido pela Home).
 * Na tela EM PÉ o "tocar-tv" fica logo abaixo do texto, à ESQUERDA, com
 * a seta → apontando a TV (que fica à direita): assim ele não cobre a TV
 * que está pedindo para tocar.
 */
export default function GuiaPopup({ id, characters, activeIndex, topoLivre, onEntendi, onProximo, onPular }) {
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
      // mesmo "trilho" do rodapé: acima das setas e do selo da Netlify
      // desktop: "robos" fica acima das setas (esquerda); "tocar-tv" vai para
      // baixo da TV (a TV fica à direita, ~62% da largura)
      className={`tv-rise pointer-events-auto absolute inset-x-4 bottom-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--selo)+3.75rem)] z-30 sm:inset-x-auto sm:left-8 sm:w-[24rem] md:left-10 ${
        id === 'tocar-tv'
          ? 'lg:bottom-12 lg:left-[calc(62%-12rem)] portrait:bottom-auto portrait:top-[calc(var(--topo)+0.75rem)] portrait:right-auto portrait:w-[46%] sm:portrait:w-[19rem]'
          : // um pouco mais baixo que o resto do rodapé: assim não cobre o campo
            // "Seu nome", e ainda sobra um respiro antes das setas ← →
            'lg:bottom-[5.75rem]'
      }`}
      style={{ '--topo': `${(topoLivre ?? 0.4) * 100}%` }}
    >
      {id === 'tocar-tv' && (
        <>
          {/* em pé: seta → para a TV ao lado · deitada: seta ↑ para a TV acima */}
          <span aria-hidden className="guia-seta-lado absolute -right-8 top-8 hidden text-3xl text-[#2449d8] portrait:block">
            →
          </span>
          <span aria-hidden className="guia-seta absolute -top-9 left-1/2 -translate-x-1/2 text-3xl text-[#2449d8] portrait:hidden">
            ↑
          </span>
        </>
      )}

      <div className={`guia-card rounded-3xl ${id === 'tocar-tv' ? 'p-4 portrait:rounded-2xl' : 'p-5'}`}>
        <p className="font-mono text-xs text-[#b9c8ff]">
          {passo} de {ORDEM.length}
        </p>

        {id === 'robos' && (
          <>
            <h2 id="guia-robos" className="mt-1 text-xl font-semibold leading-tight">
              Cada robô é um serviço
            </h2>
            <p className="mt-1.5 text-sm leading-snug text-[#dbe4ff]">
              São {characters.length}, em fila. {TOQUE ? 'Deslize para o lado' : 'Use as setas ← →'} para trocar de robô.
            </p>
            {/* a "disposição": a fila dos robôs, com o que está na tela em destaque */}
            <ol className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {characters.map((c, i) => (
                <li
                  key={c.id}
                  aria-current={i === activeIndex ? 'true' : undefined}
                  className={`rounded-xl px-2.5 py-2 text-xs leading-tight transition ${
                    i === activeIndex ? 'bg-white text-[#16339f]' : 'bg-white/10 text-[#dbe4ff]'
                  }`}
                >
                  <span className="block font-semibold">{c.name}</span>
                  <span className="block opacity-80">{c.role}</span>
                </li>
              ))}
            </ol>
          </>
        )}

        {id === 'tocar-tv' && (
          <>
            <h2 id="guia-tocar-tv" className="mt-1 text-lg font-semibold leading-tight sm:text-xl">
              {TOQUE ? 'Toque na TV para entrar' : 'Clique na TV para entrar'}
            </h2>
            <p className="mt-1.5 text-sm leading-snug text-[#dbe4ff]">Lá dentro tem exemplos, preços e o WhatsApp.</p>
          </>
        )}

        <div className={`mt-4 flex items-center ${ultimo ? 'justify-end' : 'justify-between'}`}>
          {/* no último passo "Pular" não faz sentido: "Entendi" já encerra */}
          {!ultimo && (
            <button onClick={onPular} className="-ml-2 rounded-full px-2 py-2 text-sm text-[#b9c8ff] hover:text-white">
              Pular guia
            </button>
          )}
          <div className="flex items-center gap-2">
            {/* "Entendi" só tira o pop-up; "Próximo" abre o cartão seguinte */}
            <button
              onClick={onEntendi}
              className={`h-10 rounded-full px-5 text-sm font-semibold transition active:scale-[0.97] ${
                ultimo
                  ? 'bg-white text-[#16339f] hover:bg-[#eaf0ff]'
                  : 'border border-white/40 text-white hover:bg-white/10'
              }`}
            >
              Entendi
            </button>
            {!ultimo && (
              <button
                onClick={onProximo}
                className="h-10 rounded-full bg-white px-5 text-sm font-semibold text-[#16339f] transition hover:bg-[#eaf0ff] active:scale-[0.97]"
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
