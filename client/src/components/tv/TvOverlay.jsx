import { useEffect, useRef, useState } from 'react'
import StaticNoise from './StaticNoise'
import { CHANNELS } from './channels'
import { mod } from '../../utils/helpers'
import { useDemos } from '../../hooks/useDemos'
import { useJourney } from '../../hooks/useJourney'
import { layoutKeyFromUrl } from '../../data/layoutPresets'
import { useSwipe } from '../../hooks/useSwipe'
import { gerarPaleta } from '../../utils/paleta'

/**
 * TV OVERLAY — a tela da TV ocupando o site.
 *
 * phase (vem da Home):
 *   'on'  → animação de LIGAR (linha branca → abre → flash)
 *   'off' → animação de DESLIGAR (achata → vira ponto → some)
 *           e no fim chama onTurnedOff() para a câmera voltar
 *
 * Camadas, de trás pra frente:
 *   conteúdo do canal → scanlines → vinheta/reflexo → chiado → letreiros (OSD)
 *
 * JORNADA GUIADA (o caminho que leva o visitante até o WhatsApp):
 *   Layouts ──"Quero este layout"──► Como funciona ──"Seguir"──► Planos
 *     ▲                                                             │
 *     └────"Mudar escolhas"──── Falar comigo ◄──escolheu o plano────┘
 * As escolhas ficam em useJourney (salvas no navegador) e aparecem no
 * indicador de etapas, no topo da TV.
 */
const SWITCH_MS = 380 // duração do chiado ao trocar de canal

// as etapas do indicador do topo: canal + como saber se já foi feita
const STEPS = [
  { id: 'layouts', label: 'Layout', done: (j) => !!j.layout },
  { id: 'processo', label: 'Como funciona', done: (j) => j.processOk },
  { id: 'planos', label: 'Plano', done: (j) => !!j.plan },
  { id: 'contato', label: 'Contato', done: () => false },
]

export default function TvOverlay({ character, phase, visitorName, whatsHref, onExit, onTurnedOff }) {
  // canais que este robô tem: "Layouts" só aparece se houver layouts prontos
  const { demos } = useDemos(character.id)
  const temLayouts = demos.some((d) => layoutKeyFromUrl(d.url))
  const channels = CHANNELS.filter((c) => !c.needsLayouts || temLayouts)

  // guardamos o ID do canal (não a posição): se a lista mudar quando as
  // demos carregarem, o visitante continua no mesmo canal
  const [channelId, setChannelId] = useState(channels[0].id)
  const channel = Math.max(0, channels.findIndex((c) => c.id === channelId))

  // escolhas do visitante (layout, plano...) — salvas no navegador
  const { journey, update, reset } = useJourney(character.id)
  const [toast, setToast] = useState(null) // aviso rápido ("Informações salvas")
  const [noise, setNoise] = useState(true) // começa com chiado (TV ligando)
  // linhas da TV: aparecem a cada canal novo e somem no 1º clique na tela
  const [linesOn, setLinesOn] = useState(true)
  const contentRef = useRef(null)
  const timers = useRef([])

  // agenda um setTimeout e guarda para cancelar se o componente sair
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms))
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  // chiado inicial some logo depois que a TV liga
  useEffect(() => {
    later(() => setNoise(false), 900)
  }, [])

  function goTo(next) {
    const alvo = mod(next, channels.length)
    if (alvo === channel || phase !== 'on') return
    setNoise(true)
    later(() => {
      setChannelId(channels[alvo].id)
      setLinesOn(true) // canal novo → linhas voltam (e a animação recomeça)
      contentRef.current?.scrollTo(0, 0) // canal novo começa do topo
    }, SWITCH_MS / 2)
    later(() => setNoise(false), SWITCH_MS)
  }

  // vai para um canal pelo id ('planos'); se o canal não existir, ignora
  function goToId(id) {
    const i = channels.findIndex((c) => c.id === id)
    if (i >= 0) goTo(i)
  }

  // celular: deslizar o dedo na tela troca de canal (como zapear)
  const swipe = useSwipe({
    enabled: phase === 'on',
    onLeft: () => goTo(channel + 1),
    onRight: () => goTo(channel - 1),
  })

  function showToast(text, ms = 2600) {
    setToast(text)
    later(() => setToast(null), ms)
  }

  // ---------- os passos da jornada ----------
  function confirmLayout() {
    showToast(`✓ Layout "${journey.layout.title}" salvo`)
    goToId('processo')
  }

  function confirmProcess() {
    update('processOk', true)
    goToId('planos')
  }

  function selectPlan(plan) {
    update('plan', { id: plan.id, name: plan.name })
    showToast('✓ Informações salvas! Agora é só falar comigo.')
    later(() => goToId('contato'), 1400) // dá tempo de ler o aviso
  }

  function restart() {
    update('processOk', false)
    update('plan', null)
    goToId(temLayouts ? 'layouts' : 'processo')
  }

  // teclado: ← → trocam de canal, Esc desliga
  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') return onExit()
      if (e.target.tagName === 'INPUT') return // digitando: setas movem o cursor do texto
      if (e.key === 'ArrowRight') goTo(channel + 1)
      if (e.key === 'ArrowLeft') goTo(channel - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const { Component, label } = channels[channel]
  const ch = `CH ${String(channel + 1).padStart(2, '0')}`
  // a barra de ação (ActionDock) aparece neste canal? então o conteúdo
  // ganha mais espaço embaixo, para nada ficar escondido atrás dela
  const temDock = acaoDaEtapa(channels[channel].id, journey) !== null

  return (
    <div className="fixed inset-0 z-50 bg-black">
      <div
        {...swipe}
        className={`tv-screen ${phase === 'off' ? 'crt-off' : 'crt-on'}`}
        // paleta do robô (--rb-*): fundo, cards e botões da TV inteira
        style={gerarPaleta(character.eyeColor).vars}
        // a animação de desligar terminou → avisa a Home
        onAnimationEnd={(e) => e.animationName === 'crt-off' && onTurnedOff()}
        // clicou em qualquer lugar da tela → some com as linhas
        onPointerDown={() => setLinesOn(false)}
      >
        {/* ---------- conteúdo do canal (rola por dentro da TV) ----------
            pt/pb = "área segura": o conteúdo nunca passa por baixo do
            letreiro (em cima) nem do controle (embaixo). No celular os
            letreiros são menores, então a área segura também é menor.
            min-h-full + justify-center = canal curto fica no MEIO da tela
            overscroll-contain: rolar até o fim NÃO arrasta a página atrás */}
        <div ref={contentRef} className={`tv-content absolute inset-0 overflow-y-auto overscroll-contain ${temDock ? 'has-dock' : ''}`}>
          <div
            className={`flex min-h-full flex-col justify-center px-5 pt-24 sm:px-6 sm:pt-32 md:px-16 md:pt-44 ${
              temDock
                ? 'pb-[calc(11rem+var(--selo))] sm:pb-[calc(14rem+var(--selo))] md:pb-[calc(16rem+var(--selo))]'
                : 'pb-[calc(7rem+var(--selo))] sm:pb-[calc(8rem+var(--selo))] md:pb-[calc(11rem+var(--selo))]'
            }`}
          >
            {/* key: canal novo = componente novo (reinicia animações) */}
            <Component
              key={channelId}
              character={character}
              visitorName={visitorName}
              whatsHref={whatsHref}
              onExit={onExit}
              journey={journey}
              business={journey.business}
              setBusiness={(fn) => update('business', fn)}
              picked={journey.layout}
              onPick={(layout) => update('layout', layout)}
              onSelectPlan={selectPlan}
              onRestart={restart}
              onReset={reset}
            />
          </div>
        </div>

        {/* ---------- efeitos de tubo ---------- */}
        {/* key={channel}: a cada canal o elemento é recriado → animação começa do zero */}
        <div key={channelId} className={`tv-lines ${linesOn ? '' : 'is-off'}`}>
          <div className="tv-scanlines" />
          <div className="tv-rollbar" />
        </div>
        <div className="tv-glass" />
        {noise && <StaticNoise opacity={0.85} />}

        {/* ---------- OSD (letreiros da TV) ---------- */}
        <div className="tv-osd pointer-events-none absolute left-5 top-5 sm:left-8 sm:top-7 md:left-12 md:top-9">
          <span className="block text-3xl leading-none sm:text-4xl md:text-6xl">{ch}</span>
          {/* no celular o nome do canal já aparece no controle (embaixo):
              aqui fica só o "CH 03", e sobra mais altura para o conteúdo */}
          <span className="mt-2 hidden text-sm opacity-90 sm:block md:text-base">{label.toUpperCase()}</span>
        </div>

        <div className="tv-osd absolute right-5 top-5 flex items-center gap-4 text-right text-sm sm:right-8 sm:top-7 md:right-12 md:top-9 md:text-base">
          {/* lg–2xl: o indicador de etapas (no meio) ocupa esse espaço →
              o nome some para não encavalar ("ContatoUMA") */}
          <span className="hidden opacity-80 sm:block lg:hidden 2xl:block">
            {character.name} · {character.role.toUpperCase()}
          </span>
          {/* min-h-10: alvo de toque confortável para o dedo (≥ 40px) */}
          <button onClick={onExit} className="min-h-10 rounded-lg border border-current px-3 py-1.5 hover:bg-white/10 sm:px-4">
            ⏻ SAIR
          </button>
        </div>

        {/* ---------- indicador de etapas (topo, no meio) ---------- */}
        <ol className="absolute left-1/2 top-9 z-10 hidden -translate-x-1/2 items-center gap-2 lg:flex">
          {STEPS.filter((s) => channels.some((c) => c.id === s.id)).map((s, i) => {
            const feito = s.done(journey)
            const atual = channels[channel].id === s.id
            return (
              <li key={s.id} className="flex items-center gap-2">
                {i > 0 && <span className="h-px w-6 bg-white/30" />}
                <button
                  onClick={() => goToId(s.id)}
                  className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    atual ? 'bg-white text-black' : feito ? 'tv-step-done' : 'bg-black/35 text-white/70 hover:text-white'
                  }`}
                >
                  <span className="grid h-4 w-4 place-items-center rounded-full border border-current text-[10px]">
                    {feito ? '✓' : i + 1}
                  </span>
                  {s.label}
                </button>
              </li>
            )
          })}
        </ol>

        {/* ---------- aviso rápido ---------- */}
        {toast && (
          <div
            role="status"
            className="tv-rise absolute left-1/2 top-24 z-20 w-max max-w-[calc(100%-2.5rem)] -translate-x-1/2 rounded-3xl bg-white px-5 py-3 text-center text-sm font-medium text-black shadow-2xl sm:rounded-full sm:px-6 sm:text-base md:top-28"
          >
            {toast}
          </div>
        )}

        {/* ---------- ação da etapa (logo acima do controle) ----------
            fica FORA da área que rola: sempre visível, sem cobrir os cards */}
        <ActionDock
          channelId={channels[channel].id}
          journey={journey}
          onConfirmLayout={confirmLayout}
          onConfirmProcess={confirmProcess}
        />

        {/* ---------- "controle remoto" ----------
            celular: ◄ [canal atual + pontinhos] ► (5 abas não cabem lado a lado)
            a partir de 640px (sm): a lista completa de canais */}
        {/* + var(--selo): no celular/tablet o controle fica ACIMA do selo da
            Netlify (canto de baixo à direita), senão o ► ficava coberto */}
        <nav className="absolute inset-x-0 bottom-[calc(max(1rem,env(safe-area-inset-bottom))+var(--selo))] z-10 flex items-center justify-center gap-2 px-3 sm:bottom-[calc(1.5rem+var(--selo))] sm:gap-3 sm:px-4 md:bottom-[calc(2.25rem+var(--selo))]">
          <button onClick={() => goTo(channel - 1)} className="tv-osd tv-key shrink-0" aria-label="Canal anterior">◄</button>

          <div className="flex min-w-0 max-w-xs flex-1 flex-col items-center gap-1 rounded-2xl bg-black/45 px-4 py-2 backdrop-blur sm:hidden">
            <span className="text-sm font-medium">{label}</span>
            <span className="flex">
              {channels.map((c, i) => (
                // o botão é maior que o pontinho: área de toque de ~20px
                <button key={c.id} onClick={() => goTo(i)} aria-label={c.label} className="px-1.5 py-2">
                  <span className={`block h-1.5 rounded-full transition-all ${i === channel ? 'w-5 bg-white' : 'w-1.5 bg-white/40'}`} />
                </button>
              ))}
            </span>
          </div>

          <div className="hidden gap-1 overflow-x-auto rounded-full bg-black/45 p-1.5 backdrop-blur sm:flex">
            {channels.map((c, i) => (
              <button
                key={c.id}
                onClick={() => goTo(i)}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition md:px-5 md:text-base ${
                  i === channel ? 'bg-white text-black' : 'text-white/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <button onClick={() => goTo(channel + 1)} className="tv-osd tv-key shrink-0" aria-label="Próximo canal">►</button>
        </nav>
      </div>
    </div>
  )
}

/**
 * O que a barra de ação mostra em cada etapa: { texto, botao } ou null.
 * Fica separado do componente porque a TV também precisa saber SE a
 * barra aparece (para dar espaço ao conteúdo embaixo).
 */
function acaoDaEtapa(channelId, journey, handlers = {}) {
  if (channelId === 'layouts' && journey.layout) {
    return {
      texto: (
        <>
          Escolhido: <strong className="tv-accent-text">{journey.layout.title}</strong>
        </>
      ),
      // curto: no celular a barra mostra SÓ o botão (o texto vai dentro dele)
      botao: { label: 'Quero este layout →', curto: `Quero o ${journey.layout.title} →`, onClick: handlers.onConfirmLayout },
    }
  }
  if (channelId === 'processo') {
    return {
      texto: journey.layout ? (
        <>
          Layout <strong className="tv-accent-text">{journey.layout.title}</strong> registrado ✓
        </>
      ) : (
        'Entendeu como funciona?'
      ),
      botao: { label: 'Seguir para os planos →', onClick: handlers.onConfirmProcess },
    }
  }
  if (channelId === 'planos' && !journey.plan) return { texto: 'Escolha um plano para continuar', botao: null }
  return null
}

/**
 * A barra de ação de cada etapa. Cada canal da jornada tem o seu botão
 * de "próximo passo"; nos outros canais a barra não aparece.
 * Celular: texto em cima e botão largura total embaixo (fácil de tocar).
 */
function ActionDock({ channelId, journey, onConfirmLayout, onConfirmProcess }) {
  const acao = acaoDaEtapa(channelId, journey, { onConfirmLayout, onConfirmProcess })
  if (!acao) return null
  const { texto, botao } = acao

  // celular: barra compacta (só o botão, ou só o aviso quando não há botão)
  // → sobra mais altura para o conteúdo do canal
  return (
    <div className="tv-rise absolute inset-x-0 bottom-[calc(max(1rem,env(safe-area-inset-bottom))+3.75rem+var(--selo))] z-10 flex justify-center px-3 sm:bottom-[calc(5.5rem+var(--selo))] sm:px-4 md:bottom-[calc(6.5rem+var(--selo))]">
      <div className="flex w-full max-w-2xl flex-col items-stretch gap-2 rounded-2xl bg-black/75 p-2 backdrop-blur sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:px-5 sm:py-3">
        <span className={`text-center text-sm text-white/90 sm:text-left sm:text-base ${botao ? 'hidden sm:inline' : 'py-1'}`}>{texto}</span>
        {botao && (
          <button
            onClick={botao.onClick}
            className="rb-cta min-h-11 truncate rounded-full px-6 py-2.5 font-semibold"
          >
            <span className="sm:hidden">{botao.curto ?? botao.label}</span>
            <span className="hidden sm:inline">{botao.label}</span>
          </button>
        )}
      </div>
    </div>
  )
}
