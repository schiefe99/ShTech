# Deploy da SHTECH (Netlify + Turso)

```
Visitante ──► Netlify ──► site React (client/dist)
                 └──► /api/* ──► função "api" (o Express) ──► Turso (banco)
```

Tudo no plano grátis: a Netlify permite uso comercial no Free, e o Turso
guarda o banco (o mesmo SQLite, na nuvem). Site e API no MESMO endereço.

## 0. Antes de cada deploy

```bash
node tools/security-check.mjs      # só suba com 0 falha(s)
```

## 1. Banco no Turso (uma vez)

1. turso.tech → **Sign up** → entre com o GitHub.
2. **Create Database** → nome `shtech` → região mais perto do Brasil.
3. Na página do banco, copie a **URL** (`libsql://shtech-....turso.io`).
4. **Generate Token** (ou "Create Token") → copie o token. Ele só aparece uma vez.

## 2. Site na Netlify (uma vez)

1. netlify.com → **Sign up** → **GitHub** → autorize a Netlify.
2. **Add new project → Import an existing project → GitHub** → escolha `ShTech`.
   Se o repositório não aparecer: "Configure the Netlify app on GitHub" e libere o `ShTech`.
3. A Netlify lê o `netlify.toml` sozinha. Não mude build, publish nem functions.
4. Antes de **Deploy**, em **Environment variables**, cadastre:

| Variável | Valor |
| --- | --- |
| `ADMIN_PASSWORD_HASH` | do seu `server/.env`, **sem** as aspas simples |
| `SESSION_SECRET` | do seu `server/.env`, **sem** as aspas simples |
| `TURSO_DATABASE_URL` | a URL `libsql://...` do passo 1 |
| `TURSO_AUTH_TOKEN` | o token do passo 1 |
| `CORS_ORIGIN` | `https://SEUSITE.netlify.app` (depois some o seu domínio, com vírgula) |

5. **Deploy**. Teste `https://SEUSITE.netlify.app/api/health` → `{"ok":true}`.
   No primeiro acesso o banco vazio recebe o seed sozinho.
6. Entre em `/admin` e ajuste o que tinha mudado no seu PC (ex.: preço da Assinatura):
   o banco da produção começa do seed, não copia o seu `shtech.db`.

A partir daí, todo `git push` na `main` publica sozinho.

## 3. Domínio (quando comprar)

Netlify → **Domain management → Add a domain** → siga as instruções (registros
DNS no Registro.br, copiados da tela da Netlify). O HTTPS é criado sozinho.
Depois, some o domínio no `CORS_ORIGIN`.

## 4. Conferir em produção

```bash
node tools/security-check.mjs --live https://SEUSITE.netlify.app
```

## Como roda no seu PC (nada mudou no dia a dia)

```bash
cd server && npm install && npm run dev     # API em localhost:3001 (banco: server/shtech.db)
cd client && npm run dev                    # site em localhost:5173
```

## O que está protegido

| Camada | Proteção |
|---|---|
| Senha | Hash scrypt (salt + custo alto) em variável de ambiente; comparação em tempo constante |
| Login | Token assinado (HMAC-SHA256), expira em 8h, fica no `sessionStorage` |
| Força bruta | 5 senhas erradas → IP bloqueado por 15 min (contagem no banco) |
| API | POST/PATCH/DELETE/reset só com token; GET público (o site precisa) |
| Dados | SQL só com parâmetros; links validados (bloqueia `javascript:`); cores validadas; corpo ≤ 100 kb |
| Cabeçalhos | CSP, X-Frame-Options, nosniff, HSTS, Referrer-Policy (site no `netlify.toml`, API no Express) |
| Build | Sem sourcemaps; admin carregado à parte (lazy) |
