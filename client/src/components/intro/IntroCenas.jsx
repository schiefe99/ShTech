/**
 * CENAS DA INTRO — uma miniatura do que cada serviço entrega, desenhada
 * em HTML/CSS (sem imagem pesada, carrega na hora). Cada uma é a tela de
 * um "canal" na intro. Cores: cinza claro de interface + azul.
 *
 * Todas cabem num quadro 16:10 (o "monitor" da intro) e usam só
 * porcentagens/em: escalam junto com ele, do celular ao desktop.
 */

const azul = 'var(--fib-azul-89)'

/** moldura de navegador: barra com 3 bolinhas + endereço */
function Navegador({ endereco, children }) {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-[0.6em] bg-[var(--fib-fundo)] text-[#1b2333] shadow-[0_0.6em_1.6em_rgba(6,22,54,0.5)]">
      <div className="flex items-center gap-[0.35em] border-b border-[var(--fib-neutro-35)] bg-[#e4e9f3] px-[0.7em] py-[0.45em]">
        {['#c6ccd8', '#c6ccd8', '#c6ccd8'].map((c, i) => (
          <span key={i} className="h-[0.5em] w-[0.5em] rounded-full" style={{ background: c }} />
        ))}
        <span className="ml-[0.5em] flex-1 truncate rounded-full bg-[#f6f8fb] px-[0.7em] py-[0.15em] text-[0.62em] text-[#6b7487]">
          {endereco}
        </span>
      </div>
      <div className="relative min-h-0 flex-1">{children}</div>
    </div>
  )
}

function Landing() {
  return (
    <Navegador endereco="studiobela.com.br">
      <div className="absolute inset-0">
        <img src="/layouts/static/academia-hero-760.webp" alt="" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0b1430]/85 via-[#0b1430]/45 to-transparent" />
        <div className="absolute left-[7%] top-1/2 w-[55%] -translate-y-1/2 text-white">
          <p className="text-[0.62em] opacity-80">Pilates e funcional em Londrina</p>
          <p className="mt-[0.25em] text-[1.35em] font-semibold leading-[1.05]">Studio Bela</p>
          <span className="mt-[0.7em] inline-block rounded-full bg-[#25d366] px-[0.9em] py-[0.4em] text-[0.62em] font-semibold text-[#06301a]">
            Agendar pelo WhatsApp
          </span>
        </div>
      </div>
    </Navegador>
  )
}

function Loja() {
  const produtos = [
    ['Legging Aurora', '89,90', '#c9d4ff'],
    ['Top Brisa', '59,90', '#dfe3ea'],
    ['Biquíni Coral', '119,90', '#ffd9cf'],
    ['Short Duna', '69,90', '#d6efe2'],
  ]
  return (
    <Navegador endereco="lojaduna.com.br">
      <div className="flex h-full flex-col p-[0.7em]">
        <div className="flex items-center justify-between">
          <span className="text-[0.8em] font-semibold">Duna Fitness</span>
          <span className="rounded-full px-[0.6em] py-[0.15em] text-[0.58em] font-semibold text-white" style={{ background: azul }}>
            Sacola · 2
          </span>
        </div>
        <div className="mt-[0.6em] grid min-h-0 flex-1 grid-cols-4 gap-[0.45em]">
          {produtos.map(([nome, preco, cor]) => (
            <div key={nome} className="flex min-h-0 flex-col rounded-[0.4em] bg-white p-[0.35em]">
              <div className="min-h-0 flex-1 rounded-[0.3em]" style={{ background: cor }} />
              <p className="mt-[0.3em] truncate text-[0.5em]">{nome}</p>
              <p className="text-[0.55em] font-semibold">R$ {preco}</p>
            </div>
          ))}
        </div>
        <span className="mt-[0.6em] self-end rounded-full bg-[#25d366] px-[0.9em] py-[0.35em] text-[0.58em] font-semibold text-[#06301a]">
          Finalizar pedido no WhatsApp
        </span>
      </div>
    </Navegador>
  )
}

function Sistema() {
  const barras = [38, 52, 44, 70, 61, 82, 76]
  return (
    <Navegador endereco="app.estoquefacil.com.br">
      <div className="flex h-full">
        <div className="flex w-[18%] flex-col gap-[0.45em] bg-[#1b2333] p-[0.6em]">
          <span className="h-[0.55em] w-[70%] rounded-full" style={{ background: azul }} />
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="h-[0.4em] w-[85%] rounded-full bg-white/20" />
          ))}
        </div>
        <div className="flex min-w-0 flex-1 flex-col p-[0.7em]">
          <div className="grid grid-cols-3 gap-[0.45em]">
            {[
              ['Pedidos hoje', '48'],
              ['Em estoque', '1.204'],
              ['A repor', '7'],
            ].map(([rotulo, valor]) => (
              <div key={rotulo} className="rounded-[0.4em] bg-white p-[0.45em]">
                <p className="truncate text-[0.48em] text-[#6b7487]">{rotulo}</p>
                <p className="text-[0.95em] font-semibold leading-tight">{valor}</p>
              </div>
            ))}
          </div>
          <div className="mt-[0.5em] flex min-h-0 flex-1 items-end gap-[0.4em] rounded-[0.4em] bg-white p-[0.55em]">
            {barras.map((h, i) => (
              <span
                key={i}
                className="flex-1 rounded-t-[0.2em]"
                style={{ height: `${h}%`, background: i === barras.length - 2 ? azul : '#c9d4ff' }}
              />
            ))}
          </div>
        </div>
      </div>
    </Navegador>
  )
}

function Design() {
  const cores = ['#1b2333', '#2f5bff', '#8fb0ff', '#e2e6ee', '#ffb86b']
  return (
    <Navegador endereco="figma · marca Café Sereno">
      <div className="grid h-full grid-cols-[1.1fr_1fr] gap-[0.6em] p-[0.7em]">
        <div className="flex flex-col justify-between rounded-[0.4em] bg-white p-[0.6em]">
          <div className="flex items-center gap-[0.45em]">
            <span className="grid h-[1.6em] w-[1.6em] place-items-center rounded-full text-[0.7em] font-bold text-white" style={{ background: azul }}>
              S
            </span>
            <span className="text-[0.8em] font-semibold">Café Sereno</span>
          </div>
          <p className="text-[2.1em] font-semibold leading-none tracking-tight">Aa</p>
          <div className="flex gap-[0.35em]">
            <span className="rounded-full px-[0.8em] py-[0.3em] text-[0.55em] font-semibold text-white" style={{ background: azul }}>
              Pedir agora
            </span>
            <span className="rounded-full border border-[#1b2333] px-[0.8em] py-[0.3em] text-[0.55em] font-semibold">Cardápio</span>
          </div>
        </div>
        <div className="grid grid-rows-5 gap-[0.35em]">
          {cores.map((c) => (
            <div key={c} className="flex items-center justify-between rounded-[0.35em] px-[0.5em]" style={{ background: c }}>
              <span className={`text-[0.5em] ${c === '#e2e6ee' || c === '#ffb86b' || c === '#8fb0ff' ? 'text-[#1b2333]' : 'text-white'}`}>{c}</span>
            </div>
          ))}
        </div>
      </div>
    </Navegador>
  )
}

/**
 * Os canais da intro, na mesma ordem dos robôs da Home
 * (LUMA landing, KART loja, CORE sistemas, PIXEL design).
 */
export const CANAIS = [
  { titulo: 'Landing page', texto: 'Uma página que apresenta o seu negócio e leva o cliente para o WhatsApp.', Cena: Landing },
  { titulo: 'Loja virtual', texto: 'Catálogo com sacola. O pedido chega pronto no seu WhatsApp.', Cena: Loja },
  { titulo: 'Sistema web', texto: 'Aquela planilha vira sistema, com login e relatórios.', Cena: Sistema },
  { titulo: 'Design', texto: 'Cores, fontes e telas com a cara da sua marca.', Cena: Design },
]
