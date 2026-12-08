import { config } from './config.js'
import { app } from './app.js'
import { prepareDatabase } from './seed.js'

/**
 * SERVIDOR LOCAL — o que roda com "npm run dev" no seu PC.
 *
 * Toda a API está em app.js. Aqui só preparamos o banco e ligamos o
 * servidor na porta 3001. Na Netlify este arquivo NÃO é usado: lá o
 * mesmo app roda como função (veja lambda.js).
 */
await prepareDatabase()

app.listen(config.port, () => console.log(`API rodando em http://localhost:${config.port}/api`))
