import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useMatch, useNavigate } from 'react-router-dom'
import ChatPanel from '../components/chat/ChatPanel'
import IntroHero from '../components/intro/IntroHero'
import GuiaPopup, { RESERVA_GUIA_TV } from '../components/guia/GuiaPopup'
import { useGuia } from '../hooks/useGuia'
import { registrar } from '../services/guiaLog'
import TvOverlay from '../components/tv/TvOverlay'
import { useCharacters } from '../hooks/useCharacters'
import { useSwipe } from '../hooks/useSwipe'
import { mod } from '../utils/helpers'
import { PAGINAS, SITE } from '../data/seo'

/**
 * HOME — roda de robôs + conversa + "entrar na TV".
 *
 * A URL manda na TV:
 *   /              → TV desligada (roda de robôs)
 *   /servico/luma  → TV do LUMA ligada
 * Assim dá para compartilhar o link direto de um serviço, e o botão
 * "voltar" do navegador desliga a TV.
 *
 * FASES da transição (uma "máquina de estados"):
 *
 *   idle ──abrir──► zooming ──câmera chegou──► on ──sair──► off
 *    ▲                                                       │
 *    └────── câmera voltou ◄────── leaving ◄──TV desligou────┘
 */
const FALLBACK_MS = 3000 // se a câmera "não chegar" por algum motivo, segue assim mesmo

// O 3D (Three.js) é o arquivo mais pesado do site. O import() começa a
// baixar AGORA, assim que este arquivo roda, e o lazy() só usa a promessa
// já em andamento → o download corre em paralelo com a busca dos robôs na
// API, e o texto da Home não espera o 3D para aparecer.
const cenaPromise = import('../components/three/HomeScene')
const HomeScene = lazy(() => cenaPromise)

export default function Home() {
  const { characters, loading, error } = useCharacters()
  const [step, setStep] = useState(0)
  const [visitorName, setVisitorName] = useState('')

  const navigate = useNavigate()
  const tvId = useMatch('/servico/:id')?.params.id // id na URL (ou undefined)

  const [phase, setPhase] = useState('idle')
  const [tvCharacter, setTvCharacter] = useState(null) // robô cuja TV está aberta
  const whatsHref = useRef(null) // link montado pela conversa
  const phaseRef = useRef(phase)
  phaseRef.current = phase

  const total = characters.length
  const activeIndex = total ? mod(step, total) : 0

  // INTRO: abre ao chegar pela página inicial. Quem chega por um link
  // direto da TV (/servico/kart) já sabe para onde vai: sem intro.
  const [intro, setIntro] = useState(() => !tvId)
  function fecharIntro() {
    setIntro(false)
    registrar('intro:fechada')
  }

  // GUIA: pop-ups em sequência. "bloqueado" = algo ocupa a tela agora
  // (intro aberta ou TV ligando/ligada) → nenhum pop-up abre nessa hora.
  const guia = useGuia({ bloqueado: intro || phase !== 'idle' })

  // GUIA "toque na TV": reserva espaço embaixo da TV para o cartão.
  // fundoLivre = até onde a TV pode descer (0..1), medido pela base do
  // rodapé (que já respeita o selo da Netlify e a barra do iPhone)
  const guiaNaTv = guia.aberto === 'tocar-tv' && phase === 'idle'
  // tela muito baixa: o 1º pop-up pede as setas ← → emprestadas (GuiaPopup)
  const [rodapeDoGuia, setRodapeDoGuia] = useState(false)
  const rodapeOculto = guiaNaTv || (rodapeDoGuia && guia.aberto === 'robos')
  const rodapeRef = useRef(null)
  const [fundoLivre, setFundoLivre] = useState(null)
  useLayoutEffect(() => {
    const rodape = rodapeRef.current
    if (!guiaNaTv || !rodape) return setFundoLivre(null)
    const medir = () => {
      const tela = rodape.closest('main').getBoundingClientRect()
      const base = Math.min(rodape.getBoundingClientRect().bottom - tela.top, tela.height - 16) // nunca fora da tela
      const fim = (base - RESERVA_GUIA_TV) / tela.height
      setFundoLivre(Math.round(fim * 100) / 100)
    }
    medir()
    window.addEventListener('resize', medir)
    return () => window.removeEventListener('resize', medir)
  }, [guiaNaTv])

  // LOG: troca de robô (pelo dedo, setas ou clique). Pula o 1º render.
  const primeiroIndice = useRef(true)
  useEffect(() => {
    if (primeiroIndice.current) return void (primeiroIndice.current = false)
    if (phaseRef.current === 'idle' && total) registrar('robo:trocou', { robo: characters[activeIndex].id })
  }, [activeIndex]) // eslint-disable-line react-hooks/exhaustive-deps

  // LOG: TV ligou/desligou. Olha a URL (e não o botão) porque a TV abre
  // de vários jeitos: botão, toque no robô, "Vamos conversar", link direto.
  const tvAnterior = useRef(tvId)
  useEffect(() => {
    if (tvId && tvId !== tvAnterior.current) registrar('tv:aberta', { robo: tvId })
    if (!tvId && tvAnterior.current) registrar('tv:fechada', { robo: tvAnterior.current })
    tvAnterior.current = tvId
  }, [tvId])

  // SEO no navegador: entrar/sair da TV não recarrega a página, então o
  // título da aba, a descrição e o canônico são trocados aqui (os mesmos
  // textos que o build grava no HTML de cada /servico/<id>: data/seo.js)
  useEffect(() => {
    const rota = tvId ? `/servico/${tvId}` : '/'
    const pagina = PAGINAS[rota] ?? PAGINAS['/']
    document.title = pagina.titulo
    document.querySelector('meta[name="description"]')?.setAttribute('content', pagina.descricao)
    const canonico = document.querySelector('link[rel="canonical"]')
    if (canonico) canonico.href = SITE + (PAGINAS[rota] ? rota : '/')
  }, [tvId])

  // celular: a roda ACOMPANHA o dedo enquanto ele arrasta (drag, em
  // "passos": 0.5 = meio caminho até o próximo robô) e, ao soltar, o
  // swipe decide se troca de robô ou volta para o lugar
  const drag = useRef(0)
  const swipe = useSwipe({
    enabled: phase === 'idle',
    onMove: (dx) => (drag.current = Math.max(-0.9, Math.min(0.9, -dx / (window.innerWidth * 0.8)))),
    onLeft: () => setStep((s) => s + 1),
    onRight: () => setStep((s) => s - 1),
  })

  // TELA EM PÉ: mede onde o texto termina (0 = topo, 1 = base da tela).
  // A cena 3D usa isso para encaixar o robô no espaço LIVRE abaixo dele,
  // então texto e robô nunca se encostam, nem em tela baixa (app do
  // Instagram/WhatsApp, que "comem" parte da altura).
  // Callback ref: roda quando a <section> aparece (ela só existe depois
  // que os robôs carregam) e o ResizeObserver avisa a cada mudança de tamanho.
  const [topoLivre, setTopoLivre] = useState(null)
  // onde a TV ativa está na tela (0..1), calculado pela cena 3D → guia
  const [tvTela, setTvTela] = useState(null)
  const observador = useRef(null)
  const medirTexto = useCallback((el) => {
    observador.current?.disconnect()
    if (!el) return
    const medir = () => {
      const tela = el.closest('main').getBoundingClientRect()
      const fim = (el.getBoundingClientRect().bottom - tela.top) / tela.height
      setTopoLivre(Math.round(fim * 100) / 100) // arredonda: evita re-render por 1px
    }
    observador.current = new ResizeObserver(medir)
    observador.current.observe(el)
    observador.current.observe(el.closest('main'))
    medir()
  }, [])

  // ---------- a URL mudou → liga ou desliga a TV ----------
  useEffect(() => {
    if (!total) return
    if (tvId) {
      const i = characters.findIndex((c) => c.id === tvId)
      if (i === -1) return navigate('/', { replace: true }) // id inexistente
      // gira a roda até esse robô (caminho mais curto)
      setStep((s) => {
        let diff = i - mod(s, total)
        if (diff > total / 2) diff -= total
        if (diff < -total / 2) diff += total
        return s + diff
      })
      setTvCharacter(characters[i])
      setPhase((p) => (p === 'idle' || p === 'leaving' ? 'zooming' : p))
    } else {
      setPhase((p) => (p === 'on' ? 'off' : p === 'zooming' ? 'leaving' : p))
    }
  }, [tvId, characters, total, navigate])

  // rede de segurança: nenhuma fase de câmera fica presa para sempre
  useEffect(() => {
    if (phase !== 'zooming' && phase !== 'leaving') return
    const t = setTimeout(() => setPhase((p) => (p === 'zooming' ? 'on' : p === 'leaving' ? 'idle' : p)), FALLBACK_MS)
    return () => clearTimeout(t)
  }, [phase])

  function openTv(character, href = null) {
    whatsHref.current = href
    navigate(`/servico/${character.id}`)
  }
  const closeTv = () => navigate('/')

  // câmera chegou ao destino
  function handleArrive() {
    setPhase((p) => (p === 'zooming' ? 'on' : p === 'leaving' ? 'idle' : p))
  }

  // setas trocam de robô — só com a TV desligada e fora de um input
  useEffect(() => {
    function onKey(e) {
      if (phaseRef.current !== 'idle' || e.target.tagName === 'INPUT') return
      if (e.key === 'ArrowRight') setStep((s) => s + 1)
      if (e.key === 'ArrowLeft') setStep((s) => s - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // A intro aparece já no carregamento (por cima): os robôs carregam atrás.
  // Ela fica SEMPRE na mesma posição da árvore (<>{pagina}{intro}</>):
  // se mudasse de lugar quando os robôs terminam de carregar, o React
  // desmontaria e montaria de novo (intro reiniciada e "intro:aberta" 2×).
  const comIntro = (pagina) => (
    <>
      {pagina}
      {intro && <IntroHero onClose={fecharIntro} />}
    </>
  )

  // mesmo fundo e logo da Home: a troca para a tela pronta não "pisca"
  if (loading) {
    return comIntro(
      <main className="grid h-dvh place-items-center bg-gradient-to-b from-neutral-200 to-neutral-400">
        <span className="font-display animate-pulse text-2xl font-extrabold tracking-[-0.03em]">SHTECH®</span>
      </main>
    )
  }
  if (error) return comIntro(<p className="p-8 text-red-600">Erro: {error}</p>)
  if (total === 0) return <p className="p-8">Nenhum personagem cadastrado.</p>

  const atual = characters[activeIndex]
  const tvLigada = phase === 'on' || phase === 'off'
  const uiVisivel = phase === 'idle'


  return comIntro(
    // h-dvh (dynamic viewport height): no celular, 100vh inclui a área
    // atrás da barra do navegador e cortava o rodapé; dvh é a altura VISÍVEL.
    // touch-pan-y: o navegador só rola na vertical; o gesto lateral é nosso (swipe)
    <main
      {...swipe}
      className="relative h-dvh w-full touch-pan-y overflow-hidden bg-gradient-to-b from-neutral-200 to-neutral-400"
    >
      {/* Camada 3D (fundo) */}
      <div className="absolute inset-0">
        {/* fallback={null}: enquanto o 3D baixa, aparece só o degradê do fundo */}
        <Suspense fallback={null}>
          <HomeScene
            characters={characters}
            step={step}
            drag={drag}
            topoLivre={topoLivre}
            onTvTela={setTvTela}
            fundoLivre={fundoLivre}
            phase={phase}
            tvCharacter={tvCharacter}
            onSelect={(s) => phase === 'idle' && setStep(s)}
            onEnter={phase === 'idle' ? (c) => openTv(c) : undefined}
            onArrive={handleArrive}
          />
        </Suspense>
      </div>

      {/* Camada HTML: some durante a transição (opacity + sem cliques).
          safe-area: no iPhone com "notch"/barra de gestos, o conteúdo não
          fica embaixo deles (env(safe-area-inset-*) = tamanho dessas áreas) */}
      <div
        className={`pointer-events-none absolute inset-0 flex flex-col justify-between px-5 portrait:justify-start pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--selo))] pt-[max(1.25rem,env(safe-area-inset-top))] transition-opacity duration-500 sm:px-8 sm:pb-[calc(2rem+var(--selo))] sm:pt-8 md:px-10 md:pt-10 lg:pb-10 baixa:pb-[calc(0.75rem+var(--selo))] baixa:pt-4 ${
          uiVisivel ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <header className="flex items-center justify-between">
          <span className="font-display text-xl font-extrabold tracking-[-0.03em] sm:text-2xl">SHTECH®</span>
          <button
            onClick={() => openTv(atual)}
            className={`-mr-2 rounded-full px-2 py-2 text-base hover:underline sm:text-xl ${uiVisivel ? 'pointer-events-auto' : ''}`}
          >
            Vamos conversar
          </button>
        </header>

        {/* tela EM PÉ (portrait): o texto vem logo abaixo do cabeçalho, com
            espaço reservado para o campo de resposta (min-h), e o robô fica
            embaixo dele. Tela DEITADA: coluna à esquerda, centralizada na
            altura, com o robô à direita (o layout do desktop) */}
        <section
          ref={medirTexto}
          data-guia-evitar
          className={`max-w-[46%] lg:max-w-md portrait:mt-4 portrait:min-h-[12.75rem] portrait:max-w-md sm:portrait:mt-10 ${
            uiVisivel ? 'pointer-events-auto' : ''
          }`}
        >
          {/* key: trocar de robô remonta o painel (zera o input).
              Só monta depois da intro: o robô "digita" a saudação quando a
              pessoa já está vendo (e não escondido atrás da intro) */}
          {!intro && (
            <ChatPanel
              key={atual.id}
              character={atual}
              visitorName={visitorName}
              onNameChange={setVisitorName}
              onOpenTv={(href) => openTv(atual, href)}
            />
          )}
        </section>

        {/* enquanto o guia "toque na TV" está aberto o rodapé some e o
            cartão do guia ocupa o lugar dele, embaixo da TV */}
        <footer
          ref={rodapeRef}
          data-guia-rodape
          inert={rodapeOculto ? '' : undefined}
          className={`flex items-center gap-3 transition-opacity duration-300 sm:gap-4 portrait:mt-auto ${
            rodapeOculto ? 'opacity-0' : uiVisivel ? 'pointer-events-auto' : ''
          }`}
        >
          <button
            onClick={() => setStep((s) => s - 1)}
            aria-label="Robô anterior"
            className="grid h-11 w-11 place-items-center rounded-full bg-neutral-900 text-white transition active:scale-95"
          >
            ←
          </button>
          <button
            onClick={() => setStep((s) => s + 1)}
            aria-label="Próximo robô"
            className="grid h-11 w-11 place-items-center rounded-full bg-neutral-900 text-white transition active:scale-95"
          >
            →
          </button>
          <span className="text-sm tabular-nums text-neutral-600">
            {String(activeIndex + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </span>
          {/* celular/tablet: botão de verdade para entrar na TV (some no
              desktop). Fica logo ACIMA do selo da Netlify (faixa --selo) e
              alinhado à direita com ele: mesmo formato de pílula escura e
              borda fina, para os dois parecerem do mesmo "conjunto" */}
          <button
            onClick={() => openTv(atual)}
            className="ml-auto flex h-11 items-center gap-2 rounded-full border border-white/15 bg-neutral-900 pl-4 pr-5 text-sm font-medium text-white shadow-lg transition active:scale-95 lg:hidden"
            style={{ '--tv-accent': atual.eyeColor }}
          >
            <span className="tv-enter-dot !h-2 !w-2" />
            Entrar na TV
          </button>
        </footer>
      </div>

      {/* pop-up do guia da vez (some durante a transição para a TV) */}
      {guia.aberto && uiVisivel && (
        <GuiaPopup
          id={guia.aberto}
          characters={characters}
          activeIndex={activeIndex}
          topoLivre={topoLivre}
          tvTela={tvTela}
          onRodape={setRodapeDoGuia}
          onEntendi={guia.entendi}
          onProximo={guia.proximo}
          onPular={guia.pular}
        />
      )}

      {/* A TV em tela cheia (só enquanto ligada ou desligando) */}
      {tvLigada && tvCharacter && (
        <TvOverlay
          character={tvCharacter}
          phase={phase}
          visitorName={visitorName}
          whatsHref={whatsHref.current}
          onExit={closeTv}
          onTurnedOff={() => setPhase('leaving')}
        />
      )}
    </main>
  )
}
