# Briefing Inteligente

Ferramenta **interna** da Feito em Código para levantar requisitos de clientes que querem um sistema sob medida.
Não é um CRM e não será comercializada.

Fluxo previsto: o administrador cria um briefing → o sistema gera um link público exclusivo → o cliente responde
a um questionário adaptativo → o administrador consulta as respostas → uma IA ajuda a gerar requisitos técnicos →
o administrador revisa e gera um documento técnico em PDF.

**Etapa atual: fundação técnica.** Questionário, links públicos, IA e PDF entram nas próximas etapas.

## Tecnologias

| Camada | Tecnologias |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, Vitest + Testing Library |
| Backend | Node.js, Express 5, TypeScript, Zod, Helmet, CORS, Vitest + Supertest |
| Banco | PostgreSQL 17 no Neon (projeto `briefing-inteligente`, São Paulo), Prisma 7 com o adaptador `@prisma/adapter-pg` |

## Estrutura

```
briefing-inteligente/
├─ package.json              workspaces (backend, frontend) e scripts gerais
├─ docker-compose.yml        PostgreSQL local opcional (alternativa ao Neon)
├─ backend/
│  ├─ prisma/
│  │  ├─ schema.prisma       modelos AdminUser, Segment, Briefing
│  │  ├─ migrations/         migrations versionadas
│  │  └─ seed.ts             segmentos iniciais
│  ├─ prisma.config.ts       configuração do Prisma CLI (lê DIRECT_URL/DATABASE_URL do .env)
│  ├─ src/
│  │  ├─ config/             env.ts (variáveis validadas com Zod), database.ts (cliente Prisma)
│  │  ├─ routes/             index.ts (monta /api), health.routes.ts
│  │  ├─ controllers/        health.controller.ts
│  │  ├─ services/           health.service.ts
│  │  ├─ middlewares/        error-handler.ts, not-found.ts, validate.ts (Zod)
│  │  ├─ schemas/            schemas Zod das próximas rotas
│  │  ├─ utils/              app-error.ts
│  │  ├─ generated/prisma/   cliente gerado (fora do Git)
│  │  ├─ app.ts              monta o Express (testável sem abrir porta)
│  │  └─ server.ts           sobe o servidor
│  └─ tests/                 health, erros/validação, variáveis de ambiente
└─ frontend/
   └─ src/
      ├─ components/         StatusBadge
      ├─ pages/              HomePage (status da API e do banco)
      ├─ services/           api.ts (cliente HTTP), health.service.ts
      ├─ hooks/              useApiHealth
      ├─ types/              tipos da API
      └─ layouts/            MainLayout
```

## Pré-requisitos

- Node.js 20.19 ou superior (testado com o 22)
- Acesso ao projeto `briefing-inteligente` no Neon (https://console.neon.tech), ou Docker Desktop para um PostgreSQL local

## Instalação e execução (cmd do Windows)

```
cd C:\Users\Usuário\briefing-inteligente
npm install
copy backend\.env.example backend\.env
copy frontend\.env.example frontend\.env
cd backend
npm run prisma:deploy
npm run prisma:seed
cd ..
```

Depois, em dois terminais:

```
npm run dev:backend
npm run dev:frontend
```

- API: http://localhost:3333/api/health
- Frontend: http://localhost:5173 (o Vite repassa `/api` para o backend)

Antes do `prisma:deploy`, preencha `backend\.env` com as URLs do Neon (Neon → projeto `briefing-inteligente` →
**Connect**, banco `briefing_inteligente`):

- `DATABASE_URL`: a conexão **com pooler** (o host tem `-pooler`), usada pela API;
- `DIRECT_URL`: a mesma conexão **sem** `-pooler`, usada pelas migrations do Prisma.

Para trabalhar sem internet, use o PostgreSQL local: `npm run db:up` e, no `.env`, a URL comentada do Docker nas
duas variáveis.

## Scripts

| Onde | Comando | O que faz |
|---|---|---|
| raiz | `npm test` | testes do backend e do frontend |
| raiz | `npm run typecheck` | checagem de tipos dos dois projetos |
| raiz | `npm run build` | compila backend (`backend/dist`) e frontend (`frontend/dist`) |
| raiz | `npm run db:up` / `npm run db:down` | sobe / para o PostgreSQL local do Docker (opcional) |
| backend | `npm run prisma:migrate -- --name descricao` | cria uma migration a partir do `schema.prisma` |
| backend | `npm run prisma:deploy` | aplica as migrations pendentes |
| backend | `npm run prisma:seed` | cria os segmentos iniciais (pode rodar de novo) |
| backend | `npm run prisma:studio` | abre o Prisma Studio para ver os dados |
| backend | `npm start` | roda a API compilada |

## Variáveis de ambiente

`backend/.env` (validado com Zod ao iniciar; a API não sobe com valor inválido):

| Variável | Padrão | Descrição |
|---|---|---|
| `NODE_ENV` | `development` | `development`, `test` ou `production` |
| `PORT` | `3333` | porta da API |
| `DATABASE_URL` | — (obrigatória) | URL do PostgreSQL usada pela API (no Neon, a do pooler) |
| `DIRECT_URL` | igual à `DATABASE_URL` | URL direta usada pelo Prisma CLI nas migrations (só no `prisma.config.ts`) |
| `CORS_ORIGIN` | `http://localhost:5173` | origens liberadas, separadas por vírgula |

`frontend/.env`: `VITE_API_URL` (base da API no navegador, padrão `/api`) e `API_PROXY_TARGET`
(para onde o Vite repassa `/api` em desenvolvimento).

## API

### `GET /api/health`

- `200` → `{ "status": "ok", "uptimeSeconds": 12, "timestamp": "...", "database": "up" }`
- `503` → mesmo formato, com `"status": "degraded"` e `"database": "down"` quando o banco não responde

### Erros

Todas as rotas respondem erros no mesmo formato:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Dados inválidos.", "details": [ ... ] } }
```

| Código | Status | Quando |
|---|---|---|
| `VALIDATION_ERROR` | 422 | dados reprovados pelo Zod (middleware `validate`) |
| `BAD_REQUEST` | 400 | JSON malformado, corpo grande demais (limite de 1 MB) |
| `NOT_FOUND` | 404 | rota inexistente |
| `INTERNAL_ERROR` | 500 | erro inesperado (detalhes só em desenvolvimento) |

Para erros de negócio, lance `new AppError(mensagem, status, código)` (`src/utils/app-error.ts`).

### Validação

```ts
router.post("/exemplo", validate({ body: meuSchema }), controller);
```

`validate` aceita `body`, `query` e `params`. O body e os params validados (já convertidos pelo Zod) substituem os
originais; a query validada fica em `res.locals.query` (no Express 5, `req.query` é somente leitura).

## Banco de dados

| Modelo (tabela) | Campos |
|---|---|
| `AdminUser` (`admin_users`) | id (uuid), name, email (único), passwordHash, createdAt, updatedAt |
| `Segment` (`segments`) | id (uuid), name (único), description (opcional), createdAt, updatedAt |
| `Briefing` (`briefings`) | id (uuid), clientName, companyName, email, phone, segmentId → Segment, publicTokenHash (único), status, questionnaireSnapshot (JSON), answers (JSON), createdAt, updatedAt, submittedAt |

Decisões desta etapa (ajustáveis nas próximas):

- `status` é um enum com `PENDING` (criado, aguardando o cliente), `IN_PROGRESS` (cliente respondendo) e
  `SUBMITTED` (respostas enviadas).
- `companyName`, `email`, `phone`, `segmentId`, `questionnaireSnapshot` e `answers` são opcionais: o briefing
  pode ser criado antes de o cliente responder. Se um segmento for apagado, o briefing fica sem segmento.
- Só o **hash** do token público fica no banco (`publicTokenHash`); o token em si irá apenas no link.
- Segmentos iniciais (seed): Comércio, Restaurante, Salão de beleza, Prestação de serviços, Clínica, Educação e Outros.

## Segurança básica

- Helmet (cabeçalhos de segurança) e `X-Powered-By` desligado.
- CORS só para as origens de `CORS_ORIGIN`.
- Corpo JSON limitado a 1 MB.
- Nenhuma credencial no código: tudo em `.env` (fora do Git), com modelos em `.env.example`.
- O frontend tem `noindex` (ferramenta interna).
