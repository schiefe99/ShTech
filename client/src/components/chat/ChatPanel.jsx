import { useState } from 'react'
import { useConversation } from '../../hooks/useConversation'
import { useTypewriter } from '../../hooks/useTypewriter'

// tela de toque: NÃO abre o teclado sozinho (ele cobriria o robô antes de
// a pessoa decidir responder). No desktop o foco automático ajuda.
const TOQUE = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

/**
 * CHAT PANEL — a conversa estilo Lisa, do lado esquerdo da tela.
 * Só cuida da INTERFACE; a lógica fica nos hooks.
 *
 * onOpenTv(whatsHref) → entra na TV do robô. Ao fim da conversa,
 * passa junto o link do WhatsApp já montado com as respostas.
 */
export default function ChatPanel({ character, visitorName, onNameChange, onOpenTv }) {
  const { current, text, answer, isFinished, ctaHref } = useConversation(character, {
    visitorName,
    onNameChange,
  })
  const { typed, done, skip } = useTypewriter(text)
  const [input, setInput] = useState('')

  function handleSubmit(e) {
    e.preventDefault() // impede o form de recarregar a página
    if (!input.trim()) return
    answer(input)
    setInput('')
  }

  if (!current) return null

  return (
    <div className="max-w-md">
      <p className="text-[10px] uppercase tracking-[0.25em] text-neutral-500 sm:text-xs">
        {character.role}
      </p>
      <h1 className="mt-1 text-4xl font-semibold tracking-tight sm:text-5xl baixa:text-3xl">{character.name}</h1>

      {/* clicar no texto pula a digitação */}
      <p
        onClick={skip}
        className="mt-3 min-h-[4.5rem] cursor-default text-lg leading-snug text-neutral-900 sm:mt-6 sm:min-h-[5.5rem] sm:text-2xl baixa:mt-2 baixa:min-h-[3.5rem] baixa:text-lg"
      >
        {typed}
        <span className="ml-1 inline-block h-4 w-2 animate-pulse bg-neutral-900 align-middle sm:h-6 sm:w-2.5" />
      </p>

      {/* Pergunta: aparece o campo quando terminar de digitar */}
      {done && !isFinished && (
        <form
          onSubmit={handleSubmit}
          className="mt-4 sm:mt-8 portrait:flex portrait:items-center portrait:gap-3 baixa:mt-3 baixa:flex baixa:items-center baixa:gap-3"
        >
          {/* tela em pé ou deitada e baixa: campo e botão na MESMA linha
              (economiza altura); tela deitada normal: botão embaixo */}
          <input
            key={current.id} // fala nova → campo novo (limpa e foca)
            autoFocus={!TOQUE}
            enterKeyHint="send" // teclado do celular mostra "Enviar" no lugar do Enter
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={current.placeholder ?? 'Digite aqui'}
            // text-base (16px) no celular: abaixo disso o iPhone dá zoom no campo
            className="w-full border-b border-neutral-900 bg-transparent py-2 text-base outline-none placeholder:text-neutral-500 sm:text-lg"
          />
          <div className="mt-3 flex shrink-0 justify-end sm:mt-4 portrait:mt-0 baixa:mt-0">
            <button
              type="submit"
              aria-label="Enviar"
              className="grid h-11 w-16 place-items-center rounded-full bg-white shadow transition hover:scale-105 active:scale-95"
            >
              →
            </button>
          </div>
        </form>
      )}

      {/* Fim da conversa: entra na TV (o WhatsApp vai junto, no último canal) */}
      {done && isFinished && (
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 sm:mt-8 baixa:mt-3">
          <button
            onClick={() => onOpenTv(ctaHref)}
            className="rounded-full bg-neutral-900 px-6 py-3 text-white transition hover:bg-neutral-700 active:scale-95 sm:px-7"
          >
            Ver como funciona ▸
          </button>
          <a
            href={ctaHref}
            target={ctaHref?.startsWith('http') ? '_blank' : undefined}
            rel="noreferrer"
            className="py-2 text-sm text-neutral-600 underline-offset-4 hover:text-neutral-900 hover:underline"
          >
            {current.ctaLabel ?? 'ou falar agora'}
          </a>
        </div>
      )}
    </div>
  )
}
