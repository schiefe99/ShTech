import { useEffect, useRef, useState } from 'react'
import StaticNoise from '../tv/StaticNoise'
import { CANAIS } from './IntroCenas'
import { registrar } from '../../services/guiaLog'

/**
 * INTRO — a primeira tela do site: uma TV antiga com a tela azul (VHS)
 * mostrando, canal a canal, o que a SHTECH entrega. É a mesma linguagem
 * do resto do site (robôs com cabeça de TV), então a intro já ensina a
 * metáfora: "aqui funciona como uma TV".
 *
 * Movimento: só UM, e com propósito: os canais trocam sozinhos a cada
 * ~3 s (com chiado), mostrando os 4 serviços. Quem prefere menos
 * movimento (prefers-reduced-motion) não tem troca automática; os números
 * dos canais continuam clicáveis.
 *
 * Fechar ("Conhecer os robôs", "Pular" ou Esc): a TV DESLIGA (o mesmo
 * efeito crt-off da TV dos robôs) e revela a Home. Só então chama
 * onClose, que registra "intro:fechada" e libera o guia.
 */
const TROCA_MS = 3200 // tempo em cada canal
const CHIADO_MS = 240 // duração do chiado entre canais
const DESLIGA_MS = 600 // duração do .crt-off (index.css)

const reduzMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function IntroHero({ onClose }) {
  const [canal, setCanal] = useState(0)
  const [chiado, setChiado] = useState(false)
  const [saindo, setSaindo] = useState(false)
  const caixa = useRef(null)

  useEffect(() => {
    registrar('intro:aberta')
    // foco no diálogo (não no botão): leitor de tela anuncia a intro e o
    // Tab começa por ela, sem desenhar o anel de foco no botão ao abrir
    caixa.current?.focus({ preventScroll: true })
  }, [])

  // troca automática de canal (pausa enquanto a TV está desligando)
  useEffect(() => {
    if (saindo || reduzMovimento()) return
    let t2
    const t1 = setTimeout(() => {
      setChiado(true)
      t2 = setTimeout(() => {
        setCanal((c) => (c + 1) % CANAIS.length)
        setChiado(false)
      }, CHIADO_MS)
    }, TROCA_MS)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [canal, saindo])

  function fechar(como) {
    if (saindo) return
    setSaindo(true)
    registrar('intro:fechando', { como, canal: CANAIS[canal].titulo })
    setTimeout(onClose, reduzMovimento() ? 0 : DESLIGA_MS)
  }

  useEffect(() => {
    const tecla = (e) => e.key === 'Escape' && fechar('esc')
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  })

  function irPara(i) {
    if (i === canal) return
    setChiado(true)
    setTimeout(() => {
      setCanal(i)
      setChiado(false)
    }, CHIADO_MS)
  }

  const { titulo, texto, Cena } = CANAIS[canal]

  return (
    // fundo = o "plástico" cinza da TV; a tela azul fica dentro, com respiro
    <div
      ref={caixa}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="intro-titulo"
      className="fixed inset-0 z-50 outline-none bg-gradient-to-b from-[#c9ccd3] to-[#8e939d] p-2 sm:p-3 md:p-[18px]"
    >
      <div className={`intro-tela relative h-full overflow-hidden rounded-[2rem] sm:rounded-[2.5rem] ${saindo ? 'crt-off' : ''}`}>
        {/* camadas de TV antiga (as mesmas da TV dos robôs) */}
        <div className="tv-lines">
          <div className="tv-scanlines opacity-60" />
          <div className="tv-rollbar" />
        </div>
        <div className="tv-glass" />

        {/* conteúdo rola se a tela for baixa demais (celular deitado) */}
        <div className="relative z-10 flex h-full flex-col overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-8 sm:py-7 lg:px-14 lg:py-10">
          <header className="flex items-center justify-between text-[#dfe7ff]">
            <span className="text-xl font-medium tracking-tight text-white sm:text-2xl">SHTECH®</span>
            <button onClick={() => fechar('pular')} className="-mr-2 rounded-full px-3 py-2 text-sm text-[#c4d2ff] hover:text-white">
              Pular
            </button>
          </header>

          {/* celular: tudo em coluna · desktop (lg): texto à esquerda, TV à direita */}
          <div className="my-auto grid items-center gap-4 py-3 sm:gap-6 sm:py-5 lg:grid-cols-[1fr_1.05fr] lg:gap-14">
            <div className="max-w-xl">
              <h1 id="intro-titulo" className="text-[1.6rem] font-semibold leading-[1.05] tracking-[-0.025em] text-white sm:text-5xl lg:text-6xl">
                Um site que leva clientes direto para o seu WhatsApp.
              </h1>
              <p className="mt-2 max-w-md text-[15px] leading-snug text-[#c4d2ff] sm:mt-5 sm:text-lg">
                Landing pages, lojas virtuais, sistemas e design para pequenos negócios. Do briefing ao site no ar.
              </p>
            </div>

            {/* celular: monitor um pouco menor (82%) para a intro caber inteira */}
            <figure className="w-[82%] sm:w-full">
              {/* o "monitor": quadro 16:10; font-size em vw → a cena escala junto */}
              <div className="relative aspect-[16/10] text-[2.2vw] sm:text-[1.6vw] lg:text-[0.95vw]">
                <div key={canal} className="intro-cena h-full">
                  <Cena />
                </div>
                {chiado && (
                  <div className="absolute inset-0 overflow-hidden rounded-[0.6em]">
                    <StaticNoise opacity={0.85} />
                  </div>
                )}
              </div>

              {/* celular: números em cima e legenda embaixo (largura toda,
                  2 linhas) · telas maiores: lado a lado */}
              <figcaption className="mt-2 flex flex-col gap-1.5 sm:mt-4 sm:flex-row sm:items-start sm:gap-3">
                {/* números de canal: clicáveis (e o único controle sem movimento automático) */}
                <div className="flex shrink-0 gap-1" role="tablist" aria-label="Serviços">
                  {CANAIS.map((c, i) => (
                    <button
                      key={c.titulo}
                      role="tab"
                      aria-selected={i === canal}
                      aria-label={c.titulo}
                      onClick={() => irPara(i)}
                      className={`grid h-8 w-10 place-items-center rounded-lg font-mono text-sm sm:h-9 sm:w-9 ${
                        i === canal ? 'bg-white text-[#1636b8]' : 'text-[#c4d2ff] hover:bg-white/10'
                      }`}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
                <p className="min-h-[2.5rem] text-sm leading-snug text-[#dfe7ff] sm:min-h-[2.6rem]" aria-live="polite">
                  <strong className="font-semibold text-white">{titulo}.</strong> {texto}
                </p>
              </figcaption>
            </figure>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
            <button
              onClick={() => fechar('botao')}
              className="h-12 shrink-0 rounded-full bg-white px-7 text-base font-semibold text-[#1636b8] shadow-[0_10px_30px_rgba(5,15,60,0.35)] transition hover:bg-[#eaf0ff] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-white active:scale-[0.98]"
            >
              Conhecer os robôs
            </button>
            <p className="text-sm leading-snug text-[#c4d2ff] sm:max-w-sm">
              Aqui funciona como uma TV: cada robô é um serviço. Escolha um e entre na tela dele.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
