# Referência documental — backend Express do appfinal (NÃO incluído no build/deploy)

Estes arquivos são cópias de referência do backend Express do repositório
`appfinal` (`projeto - Copia (3)/backend/routes/`). Eles **não fazem parte
do build nem do deploy** desta cópia unificada: não há importação deles em
nenhum arquivo de `src/`, e `package.json`/`vercel.json` não foram alterados
para rodar Express.

## Decisão (mesclagem de 09/12/2026)

**NÃO incorporar o backend Express como parte do deploy.**

Motivos verificados no código do appfinal:

- `index.js` da raiz importa `./routes/deputados.js` etc., mas não existe
  pasta `routes/` na raiz — as rotas vivem em
  `projeto - Copia (3)/backend/routes/`. O servidor da raiz está quebrado.
- O frontend do appfinal chama `http://localhost:8000` fixo
  (`search.js` auto-chama localhost; `votacoes.js` abaixo consulta
  `http://localhost:8000/api/deputados` para completar os resultados).
  Em produção (Vercel, front-end estático) isso não funciona.
- `backend/routes/analytics.js` está vazio (só exporta um router sem rotas).
- `backend/services/apiClient.js` é órfão (axios com retry 429, sem uso
  pelas rotas, que usam `axios` direto).
- O deploy atual é front-end estático na Vercel com rewrites para as APIs
  oficiais (`vercel.json`); adicionar Express exigiria outra hospedagem
  (servidor Node ou serverless) e revisão de CORS/segurança.

## O que foi copiado e por quê

| Arquivo | Conteúdo útil | Uso futuro |
|---|---|---|
| `votacoes.js` | DNA por **votos reais**: 10 votações-chave da Câmara + suavização de Laplace (+1/+2) | **Fase 2** — exige backend ou função serverless; é o caminho para o DNA deixar de ser estimativa por partido |
| `kpis.js` | Endpoints de KPI por parlamentar (atividade, gastos, presença, lealdade) | Referência de quais endpoints oficiais existem; parte já coberta pelo front-end via `src/services/` |
| `senadores.js` | Endpoint de autorias de senador (`/senador/{id}/autorias` → `MateriasAutoriaParlamentar...Autorias.Autoria`) | Referência para futura métrica de produção de senadores |

## Limitações conhecidas destes arquivos (não corrigidas aqui)

- `votacoes.js` depende de `http://localhost:8000/api/deputados` para
  mapear id → dados do deputado. Na fase 2, isso deve ser substituído por
  consulta direta à API da Câmara ou por cache local.
- `votacoes.js` faz 10 chamadas sequenciais à API de votos por requisição
  (sem cache); em produção precisa de cache e limite de taxa.
- `kpis.js`: `buscarLealdadeDeputado`/`buscarLealdadeSenador` retornam
  vazio; presença de senador usa endpoint não validado.
- `senadores.js`: rota de despesas só devolve link externo do Portal da
  Transparência (não há soma auditável).

## O que NÃO foi copiado do appfinal

- `backend/index.js`, `backend/routes/deputados.js`, `search.js`,
  `analytics.js`, `backend/services/apiClient.js` — quebrados, vazios ou
  órfãos (ver decisão acima).
- Todo o frontend do appfinal (`src/`, `index.html`, etc.) — duplicata
  mais antiga do FISCALIZA, sem as camadas de honestidade de dados.
