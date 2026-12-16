import CardsInterativos from '../CardsInterativos'

/**
 * CH 01 — O QUE É: o problema, a solução e os benefícios.
 * Se o visitante disse o nome na conversa, a tela fala com ele.
 *
 * Cores: paleta do robô (--rb-*, que a TV define a partir do eyeColor).
 * Benefícios: cards interativos (abas + painel), como o monitor da intro.
 */
export default function ChannelAbout({ character, visitorName }) {
  return (
    <div className="mx-auto w-full max-w-6xl text-center">
      <p className="tv-accent-text font-mono text-sm uppercase tracking-[0.3em] md:text-base">
        {visitorName ? `${visitorName}, olha só` : 'Bem-vindo'}
      </p>
      <h2 className="mx-auto mt-5 max-w-5xl text-3xl font-medium leading-[1.05] tracking-tight sm:text-4xl md:text-5xl xl:text-6xl">
        {character.tagline}
      </h2>
      <p className="mx-auto mt-8 max-w-3xl text-lg leading-relaxed text-[var(--rb-claro-13)] md:text-xl">{character.intro}</p>

      <div className="tv-rise mt-12" style={{ animationDelay: '0.15s' }}>
        <CardsInterativos
          duracao={2000} // troca de card a cada 2s
          rotuloLista="Benefícios"
          itens={(character.benefits ?? []).map((b) => ({ titulo: b.title, texto: b.text }))}
        />
      </div>
    </div>
  )
}
