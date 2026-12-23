import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { PAGINAS, SITE } from './src/data/seo.js'

// texto que vai dentro de content="..." (não pode ter aspas soltas)
const attr = (t) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/**
 * SEO POR PÁGINA (só no build).
 * O site é uma SPA: todo endereço recebe o mesmo index.html, então o
 * Google via /servico/kart com o MESMO título da página inicial (e podia
 * tratá-la como cópia). Este plugin, depois do build:
 *   1. copia o dist/index.html para dist/servico/<id>.html trocando
 *      título, descrição, og:* e o link canônico (dados em src/data/seo.js);
 *   2. escreve dist/_redirects para a Netlify servir esse arquivo em
 *      /servico/<id> (o _redirects vale ANTES do "/*" do netlify.toml).
 * O React continua igual: o arquivo é o mesmo app, só a "capa" muda.
 */
function seoPaginas() {
  return {
    name: 'seo-paginas',
    apply: 'build',
    closeBundle() {
      const dist = join(process.cwd(), 'dist')
      const base = readFileSync(join(dist, 'index.html'), 'utf8')
      const redirects = []

      for (const [rota, { titulo, descricao }] of Object.entries(PAGINAS)) {
        const url = SITE + rota
        // canônico = a própria página ("esta é a versão oficial deste endereço")
        const canonico = (h) => h.replace('</head>', `  <link rel="canonical" href="${url}" />\n  </head>`)

        // página inicial: o index.html já tem os textos certos; só ganha o canônico
        if (rota === '/') {
          writeFileSync(join(dist, 'index.html'), canonico(base))
          continue
        }

        const html = canonico(base)
          .replace(/<title>[^<]*<\/title>/, `<title>${attr(titulo)}</title>`)
          .replace(/(<meta name="description" content=")[^"]*/, `$1${attr(descricao)}`)
          .replace(/(<meta property="og:title" content=")[^"]*/, `$1${attr(titulo)}`)
          .replace(/(<meta property="og:description" content=")[^"]*/, `$1${attr(descricao)}`)
          .replace(/(<meta property="og:url" content=")[^"]*/, `$1${url}`)

        const arquivo = `${rota}.html` // /servico/kart → /servico/kart.html
        mkdirSync(dirname(join(dist, arquivo)), { recursive: true })
        writeFileSync(join(dist, arquivo), html)
        redirects.push(`${rota}  ${arquivo}  200`)
      }

      writeFileSync(
        join(dist, '_redirects'),
        '# gerado pelo vite.config.js (seoPaginas): cada serviço com seu HTML\n' + redirects.join('\n') + '\n',
      )
    },
  }
}

// Vite = servidor de desenvolvimento + build.
// Os plugins ensinam o Vite a entender JSX (react) e Tailwind v4.
export default defineConfig({
  plugins: [react(), tailwindcss(), seoPaginas()],
  server: {
    // PROXY: o front chama "/api/..." e o Vite repassa para o Express.
    // Para o navegador é tudo o mesmo endereço → sem problema de CORS.
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
  build: {
    // não publica o "mapa" do código-fonte (quem abrisse o DevTools veria tudo)
    sourcemap: false,
    // o Three.js sozinho passa de 500 kb; o aviso padrão não ajuda aqui
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        // separa as bibliotecas em arquivos próprios: quando você muda o
        // SEU código, o visitante não precisa baixar o Three.js de novo
        // (o cache do navegador continua valendo para eles)
        manualChunks(id) {
          // O "ajudante" que o Vite usa nos import() (lazy) precisa ficar num
          // arquivo que a página inicial já baixa. Se ele cair no vendor-3d,
          // o Three.js inteiro volta a ser obrigatório antes da 1ª tela.
          if (id.includes('preload-helper') || id.includes('commonjsHelpers')) return 'vendor-react'
          if (!id.includes('node_modules')) return
          if (/three|@react-three|postprocessing|maath|troika/.test(id)) return 'vendor-3d'
          if (/react-router|react-dom|scheduler|\/react\//.test(id)) return 'vendor-react'
        },
      },
    },
  },
})
