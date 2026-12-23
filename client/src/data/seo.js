/**
 * SEO DE CADA PÁGINA — título e descrição que aparecem no Google e na
 * prévia do link (WhatsApp, Instagram, Facebook, LinkedIn).
 *
 * Usado em dois lugares:
 *  1. no BUILD (vite.config.js → plugin seoPaginas): gera um HTML próprio
 *     para cada /servico/<id>, já com o título certo. O Google e os apps
 *     de mensagem leem esse HTML sem rodar JavaScript.
 *  2. no NAVEGADOR (Home.jsx): troca o título da aba quando a pessoa
 *     entra ou sai de uma TV sem recarregar a página.
 *
 * Criou um robô novo no admin? Acrescente a página dele aqui (e no
 * public/sitemap.xml) para ele ganhar título próprio no Google.
 *
 * Boas práticas: título até ~60 caracteres (o Google corta o resto),
 * descrição até ~155. Cada página com um texto DIFERENTE: páginas com o
 * mesmo título parecem cópias e o Google indexa só uma.
 */

export const SITE = 'https://shtechbr.com.br'

export const PAGINAS = {
  '/': {
    titulo: 'SHTECH — Sites, landing pages e lojas virtuais para pequenos negócios',
    descricao:
      'Landing pages, lojas virtuais, sistemas e design para pequenos negócios. Um site rápido, bonito e que leva clientes direto para o seu WhatsApp. Pronto em até 36h.',
  },
  '/servico/luma': {
    titulo: 'Landing Page Profissional que Leva ao WhatsApp | SHTECH',
    descricao:
      'Landing page rápida e bonita que apresenta seu negócio, convence o visitante e leva o cliente direto para o seu WhatsApp. Pronta em até 36h.',
  },
  '/servico/kart': {
    titulo: 'Loja Virtual com Pedido pelo WhatsApp | SHTECH',
    descricao:
      'Loja virtual sob medida com catálogo, carrinho e pedido finalizado no WhatsApp. Sua vitrine aberta 24 horas, vendendo enquanto você dorme.',
  },
  '/servico/core': {
    titulo: 'Sistemas Web, Dashboards e CRMs Sob Medida | SHTECH',
    descricao:
      'Tire sua empresa da planilha: sistemas web, dashboards e CRMs sob medida para organizar processos e acessar tudo de qualquer lugar.',
  },
  '/servico/pixel': {
    titulo: 'Design de Sites e Identidade Visual (UI) | SHTECH',
    descricao:
      'Antes do código, a cara da sua marca: design de interfaces, telas no Figma e identidade visual para sites e sistemas que passam confiança.',
  },
}
