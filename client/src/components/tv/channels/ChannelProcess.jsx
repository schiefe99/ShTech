import CardsInterativos from '../CardsInterativos'

/**
 * COMO FUNCIONA: as etapas do projeto, em ordem, como cards interativos
 * (a bolinha acende na etapa escolhida e a lista avança sozinha).
 * Cada personagem pode ter as SUAS etapas (campo `process`, editável no
 * admin). Sem isso, usa as etapas padrão abaixo.
 */
const DEFAULT_STEPS = [
  { title: 'Conversa', time: 'Dia 1', text: 'Você me conta o negócio, o público e o objetivo do site.' },
  { title: 'Layout', time: 'Dias 2–4', text: 'Monto o visual no Figma: você vê tudo antes de virar código.' },
  { title: 'Aprovação', time: 'Dia 5', text: 'Ajustamos juntos até ficar do jeito que você quer.' },
  { title: 'Desenvolvimento', time: 'Dias 6–10', text: 'O site ganha vida: rápido, responsivo e pronto para o Google.' },
  { title: 'No ar', time: 'Dia 11+', text: 'Publicado no seu domínio, com acompanhamento depois da entrega.' },
]

export default function ChannelProcess({ character }) {
  const steps = character.process?.length ? character.process : DEFAULT_STEPS

  return (
    <div className="mx-auto w-full max-w-6xl">
      <div className="text-center">
        <h2 className="text-3xl font-medium tracking-tight sm:text-4xl md:text-6xl">Como funciona</h2>
        <p className="mt-4 text-lg text-[var(--rb-claro-13)] md:text-xl">Do primeiro “oi” ao site no ar, sem surpresa.</p>
      </div>

      <div className="tv-rise mt-12" style={{ animationDelay: '0.1s' }}>
        <CardsInterativos
          marcador="ponto"
          rotuloLista="Etapas"
          itens={steps.map((s) => ({ titulo: s.title, texto: s.text, rotulo: s.time }))}
        />
      </div>
    </div>
  )
}
