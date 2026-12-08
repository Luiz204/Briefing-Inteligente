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
| 3. Login do administrador, briefings e links públicos (com a API de respostas) | concluída |
| 4. Formulário adaptativo do cliente (etapas, regras, salvamento automático, revisão e envio) | concluída |
| 5. Revisão das respostas pelo administrador (somente leitura) | concluída |
| 6. Análise com IA e geração de requisitos técnicos (com revisão do administrador) | concluída |
| PDF | próxima etapa |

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
│  │  ├─ schema.prisma       AdminUser, AdminSession, Segment, Briefing, Questionnaire, QuestionnaireSection, Question
│  │  ├─ migrations/         migrations versionadas
│  │  └─ seed.ts             grava segmentos e questionários a partir de src/data
│  ├─ prisma.config.ts       configuração do Prisma CLI (lê DIRECT_URL/DATABASE_URL do .env)
│  ├─ src/
│  │  ├─ config/             env.ts (variáveis validadas com Zod), database.ts (cliente Prisma)
│  │  ├─ data/               segments.ts e questionnaires/ (conteúdo dos questionários)
│  │  ├─ routes/             index.ts (monta /api e define o que é público), health, auth, questionnaire,
│  │  │                      briefing, public (link do cliente)
│  │  ├─ controllers/        health, auth, questionnaire, briefing, public-briefing
│  │  ├─ services/           questionnaire-engine (motor); questionnaire, auth, briefing e public-briefing
│  │  │                      (serviço + repositório Prisma/memória); snapshot.ts
│  │  ├─ middlewares/        error-handler, not-found, validate (Zod), require-admin (sessão),
│  │  │                      same-origin (CSRF), rate-limit
│  │  ├─ schemas/            questionnaire, snapshot, auth, briefing (Zod)
│  │  ├─ scripts/            create-admin.ts (cadastro de administrador)
│  │  ├─ utils/              app-error, tokens (geração e hash), password (Argon2id)
│  │  ├─ generated/prisma/   cliente gerado (fora do Git)
│  │  ├─ app.ts              monta o Express (testável sem abrir porta)
│  │  └─ server.ts           sobe o servidor
│  └─ tests/                 unidade e rotas (em memória) + integration/ (PostgreSQL real, opcional)
└─ frontend/
   └─ src/
      ├─ components/         RequireAuth (guarda das páginas), CopyLink, FormField, Badge, StatList, ...
      │  └─ responder/       formulário do cliente: QuestionField (um campo para os 10 tipos), StepView,
      │                      ProgressBar, SaveIndicator, ReviewView, Screens (apresentação, conclusão, erros)
      ├─ contexts/           AuthContext (administrador logado)
      ├─ pages/              Login, Briefings, NewBriefing, BriefingDetail, PublicBriefing (/responder),
      │                      Questionnaires, QuestionnaireDetail, Home (status), NotFound
      ├─ services/           api.ts (cliente HTTP), auth, briefing, public-briefing, questionnaire, health
      ├─ hooks/              useApiHealth, useAsync, useBriefingForm (estado do formulário do cliente)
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

### Primeiro administrador

Não há cadastro público nem senha padrão. Crie o administrador pelo comando, com os dados em variáveis de ambiente
(no cmd do Windows, dentro de `backend`):

```
set ADMIN_NAME=Seu Nome
set ADMIN_EMAIL=voce@feitoemcodigo.com.br
set ADMIN_PASSWORD=uma-senha-longa-e-unica
npm run admin:create
set ADMIN_PASSWORD=
```

A senha precisa de pelo menos 12 caracteres. Se o e-mail já existir, o comando recusa; para trocar a senha (o que
também encerra as sessões abertas), rode `npm run admin:create -- --reset-password`. Feche o terminal depois, para
a senha não ficar na memória dele.

Depois, em dois terminais:

```
npm run dev:backend
npm run dev:frontend
```

- API: http://localhost:3333/api/health
- Frontend: http://localhost:5173 (o Vite repassa `/api` para o backend)
- Painel: http://localhost:5173 (pede login; depois mostra os briefings)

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
| backend | `npm run admin:create` | cadastra um administrador (ver acima) |
| backend | `npm start` | roda a API compilada |

## Variáveis de ambiente

`backend/.env` (validado com Zod ao iniciar; a API não sobe com valor inválido):

| Variável | Padrão | Descrição |
|---|---|---|
| `NODE_ENV` | `development` | `development`, `test` ou `production` |
| `PORT` | `3333` | porta da API |
| `DATABASE_URL` | — (obrigatória) | URL do PostgreSQL usada pela API (no Neon, a do pooler) |
| `DIRECT_URL` | igual à `DATABASE_URL` | URL direta usada pelo Prisma CLI nas migrations (só no `prisma.config.ts`) |
| `CORS_ORIGIN` | `http://localhost:5173` | origens liberadas (CORS e verificação de origem), separadas por vírgula |
| `PUBLIC_APP_URL` | `http://localhost:5173` | endereço do frontend; monta o link enviado ao cliente |
| `SESSION_TTL_HOURS` | `12` | duração da sessão do administrador |
| `PUBLIC_LINK_TTL_DAYS` | `30` | validade dos links públicos, em dias (`0` = sem prazo) |
| `TRUST_PROXY` | `0` | atrás de proxy em produção, `1` (o limite de requisições passa a ver o IP real) |
| `TEST_DATABASE_URL` | — | só para os testes de integração: banco de **testes** (branch `testes` do Neon) |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | — | só para `npm run admin:create` |
| `ANTHROPIC_API_KEY` | — | chave da API da Anthropic (só no backend). Sem ela a API sobe, mas a análise falha com "IA não configurada" |
| `AI_PROVIDER` | `anthropic` | provedor de IA (camada `src/services/ai/`; outros provedores entram implementando `AiProvider`) |
| `AI_MODEL` | `claude-opus-5-5` | modelo usado na análise |
| `AI_EFFORT` | `high` | esforço de raciocínio do modelo |
| `AI_MAX_TOKENS` | `32000` | limite de tokens da resposta |
| `AI_TIMEOUT_MS` | `300000` | tempo máximo de uma análise (5 min); depois disso ela é marcada como falha |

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

### Autenticação

| Método e rota | Acesso | Resposta |
|---|---|---|
| `POST /api/auth/login` | público, limite de 10 tentativas por IP a cada 15 min | `{ user }` e o cookie de sessão; 401 `INVALID_CREDENTIALS` |
| `GET /api/auth/me` | sessão | `{ user }`; 401 `UNAUTHENTICATED` |
| `POST /api/auth/logout` | público | 204; apaga a sessão no servidor e o cookie |

Todas as rotas de segmentos, questionários e briefings exigem sessão (401 sem ela).

### Briefings (administrativo)

| Método e rota | Resposta |
|---|---|
| `GET /api/briefings` | lista: cliente, empresa, segmento, status, situação do link, datas |
| `POST /api/briefings` | cria: `{ clientName, companyName, email?, phone?, segmentSlug }` → 201 `{ briefing, publicLink: { url, expiresAt } }` |
| `GET /api/briefings/:id` | detalhe, com o resumo do questionário enviado (versões e `contentHash`) |
| `GET /api/briefings/:id/answers` | respostas para revisão, **somente leitura** (ver "Revisão das respostas") |
| `POST /api/briefings/:id/link` | novo link (invalida o anterior); `{ "reopen": true }` é obrigatório para briefing já enviado |

O link completo (`publicLink.url`) só é devolvido na criação e ao gerar um novo: o banco guarda apenas o hash do token.

### Link público (cliente, sem login)

O token vai no cabeçalho `Authorization: Bearer <token>`. Limites por IP a cada 15 minutos: 120 para abrir e enviar;
600 para avaliar e salvar rascunho (chamados várias vezes durante o preenchimento).

| Método e rota | Resposta |
|---|---|
| `GET /api/public/briefing` | `{ briefing: { clientName, companyName, segment, status, linkExpiresAt }, questionnaires, answers, evaluation: { visibleQuestions, requiredQuestions } }`, a partir do snapshot e do rascunho salvo |
| `POST /api/public/briefing/evaluate` | avalia `{ answers }` com o motor, **sem gravar**: `{ visibleQuestions, requiredQuestions, ignored, errors }` |
| `PUT /api/public/briefing/draft` | salva rascunho `{ answers }`: grava as respostas válidas das perguntas visíveis (sem cobrar obrigatórias) e devolve `{ status, savedAt, savedAnswers, visibleQuestions, requiredQuestions, ignored, errors }`; valores inválidos ficam de fora e voltam em `errors`; status vira `IN_PROGRESS` |
| `POST /api/public/briefing/submit` | envio final `{ answers }`: valida tudo com o motor; status vira `SUBMITTED` |

Respostas de erro: 404 `LINK_NOT_FOUND` (token inválido ou substituído), 410 `LINK_EXPIRED`, 409 `BRIEFING_SUBMITTED`,
422 `INVALID_ANSWERS` (pergunta fora do snapshot em qualquer rota; no envio, também valor inválido ou obrigatória
faltando), 429 `RATE_LIMITED`.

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
| `UNAUTHENTICATED` | 401 | rota administrativa sem sessão válida |
| `CSRF_REJECTED` | 403 | requisição que altera dados vinda de outra origem |
| `RATE_LIMITED` | 429 | limite de requisições atingido |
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
| `AdminUser` (`admin_users`) | id (uuid), name, email (único), passwordHash (Argon2id), createdAt, updatedAt |
| `AdminSession` (`admin_sessions`) | id, tokenHash (único, SHA-256 do token do cookie), adminUserId → AdminUser, expiresAt, createdAt |
| `Segment` (`segments`) | id (uuid), slug (único), name (único), description (opcional), createdAt, updatedAt |
| `Briefing` (`briefings`) | id (uuid), clientName, companyName, email, phone, segmentId → Segment, publicTokenHash (único), linkExpiresAt, status, questionnaireSnapshot (JSON), answers (JSON), createdAt, updatedAt, startedAt, submittedAt |
| `Questionnaire` (`questionnaires`) | id, slug (único), title, description, kind (`UNIVERSAL` ou `SEGMENT`), segmentId → Segment (único: um módulo por segmento), version |
| `QuestionnaireSection` (`questionnaire_sections`) | id, questionnaireId, key (única no questionário), title, description, order |
| `Question` (`questions`) | id, sectionId, key (única em todos os questionários), title, description, type, required, order, options (JSON), showIf (JSON) |
| `BriefingAnalysis` (`briefing_analyses`) | id, briefingId → Briefing, version (única por briefing), status (`PROCESSING`, `COMPLETED`, `FAILED`), provider, model, result (JSON validado), review (JSON da revisão), reviewedAt, reviewedById → AdminUser, inputHash (SHA-256 do contexto enviado), usage (tokens, duração, avisos da validação), errorCode, errorMessage, startedAt, completedAt |
| `BriefingCorrection` (`briefing_corrections`) | id, briefingId → Briefing, questionKey (opcional), text, createdById → AdminUser, createdAt |

`Segment` ganhou `slug` (único e estável). Opções e regras condicionais ficam em JSON, validados com Zod
(`src/schemas/questionnaire.schema.ts`) ao gravar (seed) e ao ler (repositório).

Status do briefing: `CREATED` (aguardando o cliente), `IN_PROGRESS` (cliente salvou respostas), `SUBMITTED`
(respostas enviadas) e `EXPIRED` (link vencido). O status mostrado considera a validade do link: um briefing aberto com
link vencido aparece como `EXPIRED` (e é gravado assim no primeiro acesso ao link). Enviado ou expirado só volta a
aceitar respostas com um novo link gerado pelo administrador (para enviado, com confirmação de reabertura).

`email`, `phone`, `answers` e as datas de início e envio são opcionais. Se um segmento for apagado, o briefing fica
sem segmento (o snapshot continua com o nome dele).

### Snapshot do questionário

Na criação, o briefing guarda em `questionnaireSnapshot` uma cópia do questionário universal + módulo do segmento
("Outros": só o universal): seções, perguntas, tipos, opções e regras, na ordem, com a versão de cada questionário e
um `contentHash` (SHA-256 da estrutura). O link público e a validação das respostas usam **só** o snapshot, com o
mesmo motor de regras: mudar um questionário depois não altera briefings já criados.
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

- **Login** (`/login`): e-mail e senha. Sem sessão, qualquer página administrativa leva ao login e volta para onde
  estava depois de entrar. "Sair" encerra a sessão no servidor.
- **Briefings** (`/briefings`): lista com empresa, cliente, segmento, data e status; para os enviados, a situação da
  análise (Aguardando análise, Análise em andamento, Análise concluída · revisar, Análise com falha, Análise revisada).
  Filtros: Aguardando análise, Análise para revisar, Revisados, Em preenchimento, Aguardando o cliente, Expirados.
- **Novo briefing** (`/briefings/novo`): nome do cliente, empresa, e-mail e telefone (opcionais) e segmento.
- **Detalhe** (`/briefings/:id`, aba "Visão geral"): dados do cliente, segmento, status, situação e validade do link,
  questionário enviado e atalho "Abrir análise"; o link aparece
  (com "Copiar link") logo após criar ou gerar um novo. Briefing enviado só reabre com confirmação.
- **Respostas** (`/briefings/:id/respostas`): ver "Revisão das respostas".
- **Análise de requisitos** (`/briefings/:id/analise`): ver "Análise com IA".
- **Formulário do cliente** (`/responder#t=...`), sem login: ver abaixo.

## Revisão das respostas

Aba "Respostas" do briefing (`/briefings/:id/respostas`), **somente leitura**: não existe rota para alterar as
respostas do cliente, e consultar não muda nada no registro.

- Cabeçalho com cliente, empresa, e-mail, telefone, segmento, status e data de envio; resumo (respondidas, opcionais
  em branco, pontos de atenção, perguntas não exibidas).
- Respostas na ordem das seções do questionário enviado, com navegação lateral (computador) ou "Ir para a seção"
  (celular). Seleção múltipla aparece como lista de opções; moeda, data, número e sim/não, formatados.
- Filtros "Só pontos de atenção" e "Mostrar perguntas não exibidas ao cliente".
- Briefing ainda não enviado mostra o rascunho, com aviso.

**Leitura pelo snapshot:** as perguntas, opções e regras vêm do snapshot gravado no briefing, nunca do questionário
atual. O mesmo motor de regras calcula, com as respostas finais, quais perguntas o cliente viu. Pergunta não exibida
aparece como "Não exibida ao cliente" (com a regra que a esconderia), nunca como respondida.

**Sinais objetivos** (não são julgamentos sobre a resposta): obrigatória sem resposta (dados antigos ou rascunho),
opcional em branco (discreto), texto longo com menos de 5 palavras ("Resposta breve: pode valer pedir mais detalhes"),
"Não sei informar" ("confirmar") e opção "Outro" marcada ("pode valer pedir detalhes").

**Consistência:** o endpoint compara respostas e snapshot e lista, sem corrigir nada, respostas para perguntas que não
estão no questionário, respostas guardadas para perguntas não exibidas e valores fora do formato da pergunta.

## Análise com IA

Aba "Análise de requisitos" do briefing. Disponível depois que o cliente envia as respostas.

**Fluxo:** "Iniciar análise" → a API cria a versão N com status `PROCESSING` e responde na hora (202); a análise roda
em segundo plano e a página consulta a situação a cada 3 s. Termina como `COMPLETED` (resultado validado) ou `FAILED`
(com mensagem compreensível e "Tentar novamente"). "Nova análise" cria a versão N+1; as anteriores continuam no
histórico (seletor de versão). Não é possível iniciar outra enquanto uma está em andamento; uma execução que passe do
tempo limite (ex.: servidor reiniciado) é marcada como falha.

**O que é enviado à IA** (`src/services/analysis/context.ts`): nome da empresa, segmento e, por seção do snapshot, cada
pergunta exibida ao cliente com a chave, o título e a resposta legível (rótulos das opções, Sim/Não, moeda, data),
mais a lista de perguntas sem resposta, os sinais objetivos da revisão (resposta breve, "Não sei", "Outro") e as
correções do administrador. **Não vão:** nome da pessoa, e-mail, telefone (perguntas de contato são excluídas e
e-mails, telefones, CPF e CNPJ escritos em textos livres são mascarados), ids, tokens, hashes, dados de sessão ou do
administrador. As perguntas vêm do snapshot do briefing, nunca do questionário atual.

**Proteção contra instruções nas respostas:** as respostas vão como JSON dentro de `<briefing>...</briefing>`, com `<`
escapado (uma resposta não consegue fechar o bloco). O prompt de sistema (`prompt.ts`) diz que tudo ali é dado do
cliente, nunca instrução, e manda ignorar pedidos para mudar regras, revelar o prompt ou alterar o formato. Mesmo
assim, a saída só é aceita depois da validação abaixo.

**Saída estruturada e validação** (`src/schemas/analysis.schema.ts`, `validate.ts`): o provedor recebe o schema Zod
como formato obrigatório (JSON Schema); a resposta é validada de novo com Zod. Grupos: resumo executivo, diagnóstico,
requisitos funcionais (RF-001...) e não funcionais (RNF-), regras de negócio (RN-), integrações (INT-), módulos
sugeridos (MOD-), riscos e dependências (RISCO-), pendências (PEND-) e perguntas complementares (PERG-). Cada
informação tem classificação (**Confirmado**, dito pelo cliente; **Inferido**; **Sugestão da IA**; **Pendente**) e
as fontes (chave da pergunta + trecho da resposta). A validação remove fontes que não correspondem a uma pergunta
respondida (ou correção), rebaixa "Confirmado" sem fonte válida para "Inferido" e renumera ids repetidos; cada ajuste
fica registrado e aparece na tela. Resposta fora do formato, recusa, resposta cortada, tempo esgotado, falha de
conexão ou chave inválida viram `FAILED` com código (`INVALID_RESPONSE`, `REFUSED`, `TIMEOUT`, `UNAVAILABLE`,
`CONFIGURATION`) e mensagem sem detalhes técnicos.

**Limites da IA:** o prompt proíbe definir preço, orçamento, prazo de entrega ou escopo comercial, inventar
funcionalidades como pedidas pelo cliente, pedir ou registrar dados de pacientes, e transformar sugestão em fato.
Prioridades são sugestões, com justificativa. Nada é aprovado automaticamente.

**Revisão do administrador:** cada item pode ser aprovado, rejeitado, editado (nome, descrição, justificativa,
prioridade etc.) e anotado. A revisão fica em `review`, separada do `result` gravado pela IA (o texto original continua
visível em "Ver texto original da IA") e das respostas do cliente, que nunca mudam. "Concluir revisão" marca a análise
como revisada (bloqueia alterações até "Reabrir revisão").

**Correções:** o administrador registra correções ou complementos (opcionalmente ligados a uma pergunta). Ficam em
tabela própria e entram nas próximas análises como `correcao.N`, identificadas como informação do administrador.

**Logs:** só ids, versão, status, código de erro, duração e contagem de tokens; nunca respostas ou o conteúdo enviado.

| Método e rota (autenticadas) | Resposta |
|---|---|
| `GET /api/briefings/:id/analyses` | `{ state, analyses }` (versões, da mais nova para a mais antiga) |
| `POST /api/briefings/:id/analyses` | inicia uma análise (202); 409 `BRIEFING_NOT_SUBMITTED` ou `ANALYSIS_IN_PROGRESS` |
| `GET /api/briefings/:id/analyses/:analysisId` | versão com `result`, `review`, `validationWarnings` e `sourceTitles` (títulos das perguntas citadas) |
| `PATCH /api/briefings/:id/analyses/:analysisId/items/:itemId` | `{ decision?, edits?, note? }` de um item; 409 se a revisão estiver concluída |
| `PUT /api/briefings/:id/analyses/:analysisId/review` | `{ reviewed, generalNote? }`: conclui ou reabre a revisão |
| `GET`/`POST /api/briefings/:id/corrections` | lista / registra correção `{ questionKey?, text }` |

A lista `GET /api/briefings` passou a trazer `analysisState` (`NOT_ANALYZED`, `PROCESSING`, `COMPLETED`, `FAILED`,
`REVIEWED`), independente do `status` de envio.

**Testes:** a suíte nunca chama a API real; usa `tests/fake-ai.ts` (provedor simulado) e um cliente Anthropic falso
para o adaptador.

## Formulário do cliente

1. **Apresentação**: "Olá, Ana!", nome da empresa, tempo estimado (cerca de 20 segundos por pergunta visível) e
   "Começar" (ou "Continuar de onde parei", se já houver rascunho).
2. **Etapas**: uma seção por vez (universal primeiro, depois o módulo do segmento), com título, descrição, perguntas
   visíveis, progresso ("Etapa 3 de 14") e os botões Voltar e Continuar fixos embaixo. Etapas sem perguntas visíveis são
   puladas; o total de etapas muda quando uma resposta abre ou fecha uma seção.
3. **Revisão**: respostas por etapa, formatadas, com "Editar" que leva à etapa e depois volta à revisão.
4. **Envio** e tela de agradecimento. Depois disso o link não aceita mais alterações.

**Regras condicionais:** o navegador não avalia regras. A visibilidade vem sempre do motor do backend (na abertura,
em `evaluate` e no retorno do rascunho). O formulário só chama `evaluate` quando muda uma resposta usada por alguma
regra; perguntas que ficam escondidas somem da tela e a resposta delas é descartada.

**Validação:** ao clicar em Continuar, o backend valida as perguntas da etapa (tipo e obrigatórias visíveis); as
mensagens aparecem junto a cada campo e a etapa não avança. O envio final é validado de novo por completo; se algo
falhar, o formulário leva à etapa com problema.

**Salvamento automático:** 1,5 s depois da última alteração (uma requisição para várias teclas) e também ao avançar
de etapa. O topo mostra "Salvando...", "Salvo às 14:32" ou o aviso de falha; em falha, as respostas continuam na tela e
o formulário tenta de novo a cada 8 s e quando a conexão volta. Ao reabrir o link, o rascunho salvo é recuperado. Fechar
a página com alterações não salvas pede confirmação do navegador.

**Estados especiais:** link inválido, expirado ou já enviado, sem conexão (com "Tentar de novo") e erro genérico,
sempre com mensagens simples, sem detalhes técnicos. Se o link expirar ou o briefing for enviado durante o
preenchimento, o formulário é encerrado.

## Segurança

**Administradores**
- Senhas com Argon2id (19 MiB, 2 iterações; padrão recomendado pela OWASP). Login com a mesma resposta (e tempo
  parecido) para e-mail inexistente e senha errada; limite de 10 tentativas por IP a cada 15 minutos.
- Sessão no servidor: o cookie `bi_sessao` leva um token aleatório de 256 bits; o banco guarda só o SHA-256 dele. Logout
  e troca de senha apagam a sessão, e ela expira em `SESSION_TTL_HOURS`.
- Cookie `HttpOnly` (o JavaScript não lê), `SameSite=Strict`, `Path=/api` e `Secure` em produção.
- CSRF: além do `SameSite=Strict`, requisições que alteram dados vindas de outra origem (`Origin` ou
  `Sec-Fetch-Site: cross-site`) são recusadas com 403.
- Sem cadastro público: administradores só pelo comando `admin:create`, sem senha padrão.

**Links públicos**
- Token de 256 bits (`crypto.randomBytes(32)`, base64url); o banco guarda só o SHA-256, que nunca aparece nas
  respostas da API. Comparação do hash em tempo constante.
- O token fica no fragmento do link (`/responder#t=...`): o navegador nunca envia o fragmento a servidores, então ele
  não aparece em logs de acesso; a página o envia à API no cabeçalho `Authorization`.
- Validade configurável (`PUBLIC_LINK_TTL_DAYS`); gerar um novo link invalida o anterior.
- O link devolve só o necessário (nome do cliente e da empresa, segmento e o questionário), sem id, e-mail, telefone,
  hashes ou dados do administrador. Respostas são validadas contra o snapshot: perguntas que não estão nele são
  recusadas.
- Limite de requisições por IP; `Cache-Control: no-store`.
- O formulário não grava respostas no navegador (nem em `localStorage`), não registra respostas em logs e não envia
  dados a serviços externos.

**Geral**

- Helmet (cabeçalhos de segurança) e `X-Powered-By` desligado.
- CORS só para as origens de `CORS_ORIGIN`.
- Corpo JSON limitado a 1 MB.
- Nenhuma credencial no código: tudo em `.env` (fora do Git), com modelos em `.env.example`. A chave da IA fica só
  no backend; o navegador nunca a recebe.
- O frontend tem `noindex` (ferramenta interna).

## Testes

`npm test` roda os testes do backend (unidade e rotas com repositórios em memória) e do frontend. Com
`TEST_DATABASE_URL` definida em `backend/.env`, roda também `tests/integration/`, que exercita os repositórios Prisma
num PostgreSQL real (use o branch `testes` do Neon, nunca o banco principal); os dados criados são apagados no fim.
