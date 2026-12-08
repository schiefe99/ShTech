/**
 * Função "api" da Netlify. Responde em /api/... (ver netlify.toml).
 *
 * O código de verdade está em server/src/: este arquivo só repassa.
 * Assim a API continua igual no seu PC (npm run dev) e na Netlify.
 */
export { handler } from '../../server/src/lambda.js'
