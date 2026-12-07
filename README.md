# Briefing Inteligente

Ferramenta **interna** da Feito em Código para levantar requisitos de clientes que querem um sistema sob medida.
Não é um CRM e não será comercializada.

Fluxo previsto: o administrador cria um briefing → o sistema gera um link público exclusivo → o cliente responde
a um questionário adaptativo → o administrador consulta as respostas → uma IA ajuda a gerar requisitos técnicos →
o administrador revisa e gera um documento técnico em PDF.

| Etapa | Situação |
|---|---|
| 1. Fundação técnica | concluída |
| 2. Motor de questionários (estrutura, regras condicionais, consulta administrativa) | concluída |
| Links públicos, formulário do cliente, IA, PDF | próximas etapas |

## Tecnologias

| Camada | Tecnologias |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, React Router 7, Vitest + Testing Library |
| Backend | Node.js, Express 5, TypeScript, Zod, Helmet, CORS, Vitest + Supertest |
| Banco | PostgreSQL 17 no Neon (projeto `briefing-inteligente`, São Paulo), Prisma 7 com o adaptador `@prisma/adapter-pg` |

## Estrutura

```
briefing-inteligente/
├─ package.json              workspaces (backend, frontend) e scripts gerais
├─ docker-compose.yml        PostgreSQL local opcional (alternativa ao Neon)
├─ backend/
│  ├─ prisma/
│  │  ├─ schema.prisma       AdminUser, Segment, Briefing, Questionnaire, QuestionnaireSection, Question
│  │  ├─ migrations/         migrations versionadas
│  │  └─ seed.ts             grava segmentos e questionários a partir de src/data
│  ├─ prisma.config.ts       configuração do Prisma CLI (lê DIRECT_URL/DATABASE_URL do .env)
│  ├─ src/
│  │  ├─ config/             env.ts (variáveis validadas com Zod), database.ts (cliente Prisma)
│  │  ├─ data/               segments.ts e questionnaires/ (conteúdo dos questionários)
│  │  ├─ routes/             index.ts (monta /api), health, questionnaire (segmentos e questionários)
│  │  ├─ controllers/        health, questionnaire
│  │  ├─ services/           health; questionnaire-engine (motor), questionnaire.service/.repository/.types
│  │  ├─ middlewares/        error-handler.ts, not-found.ts, validate.ts (Zod)
│  │  ├─ schemas/            questionnaire.schema.ts (definições, regras, respostas), entradas das rotas
│  │  ├─ utils/              app-error.ts
│  │  ├─ generated/prisma/   cliente gerado (fora do Git)
│  │  ├─ app.ts              monta o Express (testável sem abrir porta)
│  │  └─ server.ts           sobe o servidor
│  └─ tests/                 health, erros, ambiente, definições, motor e rotas dos questionários
└─ frontend/
   └─ src/
      ├─ components/         StatusBadge, Badge, StatList, QuestionItem, ConditionRule, PageState
      ├─ pages/              HomePage, QuestionnairesPage, QuestionnaireDetailPage, NotFoundPage
      ├─ services/           api.ts (cliente HTTP), health e questionnaire
      ├─ hooks/              useApiHealth, useAsync
      ├─ types/              tipos da API
      ├─ utils/              rótulos dos tipos e descrição das regras em português
      ├─ layouts/            MainLayout (cabeçalho e navegação)
      └─ routes.tsx          rotas do React Router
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
- Questionários: http://localhost:5173/questionarios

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
| backend | `npm run prisma:seed` | grava segmentos e questionários de `src/data` (pode rodar de novo) |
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

### Segmentos e questionários

| Método e rota | Resposta |
|---|---|
| `GET /api/segments` | segmentos, cada um com o resumo do seu módulo (`questionnaire: null` em "Outros") |
| `GET /api/segments/:slug/questionnaire` | `{ segment, questionnaires: [universal, módulo] }`, na ordem de exibição |
| `POST /api/segments/:slug/questionnaire/evaluate` | aplica as regras e valida `{ "answers": { ... } }` (ver abaixo) |
| `GET /api/questionnaires` | resumo de todos os questionários (contagens de seções, perguntas, obrigatórias e condicionais) |
| `GET /api/questionnaires/:slug` | questionário completo: seções, perguntas, opções e regras |

Exemplo de avaliação:

```
POST /api/segments/comercio/questionnaire/evaluate
{ "answers": { "comercio.emite_documentos_fiscais": "sim", "geral.qtd_usuarios": 3 } }
```

Resposta: `valid`, `visibleQuestions` (perguntas que aparecem com essas respostas), `requiredQuestions`
(obrigatórias entre as visíveis), `answers` (respostas válidas, normalizadas), `ignored` (respostas de perguntas
escondidas pelas regras, descartadas) e `errors` com `REQUIRED`, `INVALID_VALUE` ou `UNKNOWN_QUESTION`.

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

| `Questionnaire` (`questionnaires`) | id, slug (único), title, description, kind (`UNIVERSAL` ou `SEGMENT`), segmentId → Segment (único: um módulo por segmento), version |
| `QuestionnaireSection` (`questionnaire_sections`) | id, questionnaireId, key (única no questionário), title, description, order |
| `Question` (`questions`) | id, sectionId, key (única em todos os questionários), title, description, type, required, order, options (JSON), showIf (JSON) |

`Segment` ganhou `slug` (único e estável). Opções e regras condicionais ficam em JSON, validados com Zod
(`src/schemas/questionnaire.schema.ts`) ao gravar (seed) e ao ler (repositório).

Decisões da etapa 1 (ajustáveis nas próximas):

- `status` é um enum com `PENDING` (criado, aguardando o cliente), `IN_PROGRESS` (cliente respondendo) e
  `SUBMITTED` (respostas enviadas).
- `companyName`, `email`, `phone`, `segmentId`, `questionnaireSnapshot` e `answers` são opcionais: o briefing
  pode ser criado antes de o cliente responder. Se um segmento for apagado, o briefing fica sem segmento.
- Só o **hash** do token público fica no banco (`publicTokenHash`); o token em si irá apenas no link.
- Segmentos (seed): Comércio, E-commerce, Salão de beleza e estética, Restaurante, Prestação de serviços, Clínica,
  Educação e Outros.

## Motor de questionários

Todo briefing usa o **questionário universal** (Parte A: 9 seções, para qualquer negócio) e, depois dele, o **módulo
do segmento** do cliente (Parte B). O segmento "Outros" usa só o universal.

| Questionário | Seções | Perguntas | Obrigatórias | Condicionais |
|---|---|---|---|---|
| Universal | 9 | 41 | 16 | 6 |
| Comércio | 7 | 23 | 8 | 11 |
| E-commerce | 8 | 24 | 7 | 7 |
| Salão de beleza e estética | 6 | 18 | 4 | 8 |
| Restaurante | 7 | 19 | 5 | 10 |
| Prestação de serviços | 7 | 20 | 6 | 10 |
| Clínica | 5 | 17 | 6 | 9 |
| Educação | 7 | 18 | 6 | 4 |

**Tipos de resposta:** texto curto (até 200 caracteres), texto longo (até 5.000), número (≥ 0), moeda (R$, até 2
casas), sim ou não (`true`/`false`), seleção única (valor da opção), seleção múltipla (lista de valores), data
(`AAAA-MM-DD`), e-mail e telefone (DDD + número, com ou sem +55).

**Regras condicionais** (`showIf`), configuradas nos arquivos dos questionários, nunca no React:

```ts
{ question: "comercio.emite_documentos_fiscais", operator: "equals", value: "sim" }    // igualdade
{ question: "geral.prazo_desejado", operator: "notEquals", value: "sem_prazo" }       // diferença
{ question: "comercio.formas_pagamento", operator: "includes", value: "crediario" }    // opção marcada (seleção múltipla)
{ all: [regra, regra] }  // todas            { any: [regra, regra] }  // alguma
```

- A pergunta usada pela regra precisa vir **antes** (no mesmo questionário ou no universal): isso impede ciclos.
- Regra sobre pergunta sem resposta, ou escondida, não é satisfeita; esconder uma pergunta esconde as que dependem
  dela.
- Obrigatória condicional só é cobrada quando aparece. Respostas de perguntas escondidas são descartadas.
- Exemplos da especificação: emissão fiscal (Comércio, seção "Emissão fiscal"), estoque (Comércio, Restaurante e
  E-commerce) e agendamento (Salão, Prestação de serviços e Clínica, com a mesma seção em
  `data/questionnaires/agendamento.ts`).

**Clínica:** dados de saúde são sensíveis. O módulo pergunta só sobre processos e funcionalidades; as seções de
pacientes e prontuário avisam para não informar dados de pacientes.

### Editar ou criar perguntas

1. Edite o arquivo do questionário em `backend/src/data/questionnaires/` (ou crie um e inclua-o em `index.ts`; um
   segmento novo entra em `backend/src/data/segments.ts`).
2. Se mudar o sentido de perguntas já publicadas, aumente `version`.
3. Rode `npm test` (as definições são validadas: tipos, opções, chaves repetidas e regras) e
   `npm run prisma:seed` no backend.

Chaves de pergunta e valores de opção são **estáveis**: as respostas são gravadas por eles. Para mudar um texto,
troque só o título ou o rótulo. O seed sincroniza o banco: cria, atualiza e remove o que saiu dos arquivos.

## Telas administrativas

- **Questionários** (`/questionarios`): o universal com as contagens e a lista de segmentos, com o módulo de cada um.
- **Detalhe** (`/questionarios/:slug`): seções e perguntas numeradas, tipo, obrigatória ou opcional, opções e a regra
  condicional em português ("Exibida quando «...» for «Sim»"), com filtros Todas / Obrigatórias / Opcionais /
  Condicionais.

Ainda não há login de administrador: as telas e a API de consulta estão abertas (rodam localmente). A autenticação
entra numa próxima etapa, antes de publicar a ferramenta.

## Segurança básica

- Helmet (cabeçalhos de segurança) e `X-Powered-By` desligado.
- CORS só para as origens de `CORS_ORIGIN`.
- Corpo JSON limitado a 1 MB.
- Nenhuma credencial no código: tudo em `.env` (fora do Git), com modelos em `.env.example`.
- O frontend tem `noindex` (ferramenta interna).
