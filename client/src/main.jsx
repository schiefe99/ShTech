import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

// SELO "Powered by Netlify": no plano grátis a Netlify mostra um selo no
// canto de baixo à direita, por cima do site. A classe .com-selo reserva
// esse espaço (variável --selo no index.css) para os nossos botões ficarem
// logo ACIMA dele. Plano pago / selo desligado? defina VITE_NETLIFY_BADGE=false
if (import.meta.env.VITE_NETLIFY_BADGE !== 'false') document.documentElement.classList.add('com-selo')

// Ponto de entrada: monta o <App /> dentro da <div id="root"> do index.html
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
