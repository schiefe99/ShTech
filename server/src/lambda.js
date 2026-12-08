import serverless from 'serverless-http'
import { app } from './app.js'

/**
 * LAMBDA — a ponte entre a Netlify e o Express.
 *
 * Uma função da Netlify recebe um "evento" (método, caminho, cabeçalhos,
 * corpo) e devolve uma resposta. O Express espera req/res de Node.
 * O serverless-http traduz um no outro: o app.js não precisa saber que
 * está numa função.
 *
 * Fica dentro de server/ (e não em netlify/functions/) para achar as
 * dependências em server/node_modules.
 */
export const handler = serverless(app)
