# FISCALIZA

Plataforma de fiscalizacao parlamentar feita com React, Vite e Tailwind CSS. O objetivo e ajudar qualquer cidadao a consultar deputados e senadores com dados oficiais, linguagem simples e avisos claros de limitacao.

Regra principal do projeto: um card honesto dizendo `dado indisponivel` e melhor do que um numero bonito sem fonte.

## Como rodar

```bash
npm install
npm run dev
```

Depois abra o endereco exibido no terminal, normalmente `http://localhost:5173`.

Para validar a versao de producao:

```bash
npm test -- --run
npm run build
```

## Arquitetura atual

Esta copia do projeto e um front-end Vite com proxies para APIs oficiais:

- `/api/camara` aponta para `https://dadosabertos.camara.leg.br`
- `/api/camara-portal` aponta para `https://www.camara.leg.br`
- `/api/senado` aponta para `https://legis.senado.leg.br/dadosabertos`

Ha tambem uma integracao opcional com Supabase Free para fila de correcoes e publicacao manual de dados validados.

Camadas importantes:

- `src/services/http.js`: cache em memoria, timeout e retry para chamadas oficiais.
- `src/services/camara.js`: adaptador seguro da Camara.
- `src/services/senado.js`: adaptador seguro do Senado.
- `src/services/benefits.js`: checagens oficiais para selo de austeridade.
- `src/services/annualSummaries.js`: cache publico de resumos anuais para medias e rankings.
- `src/lib/data-quality.js`: contrato interno de qualidade dos KPIs.
- `src/lib/legislative-logic.js`: calculos auditaveis.
- `src/adapters/parliamentarians.js`: normalizacao comum de deputados e senadores.

## Mesclagem 09/12/2026 (FISCALIZA + TESTE2V1)

Esta copia unificada tem o FISCALIZA como base e resgata o que era
aproveitavel do TESTE2V1, sem tocar em deploy, Supabase ou Vercel.

### Resgatado do TESTE2V1

- `src/lib/legislative-logic.js`: `calculateDeputadoProducaoLegislativa`
  (PL/PLP 20, PEC 60, MPV 30, relatoria inferida 40, /300),
  `calculateDeputadoRelatorScore` (10 pontos por item inferido, teto 100),
  `calculateDeputadoGastos` (teto anual de referencia R$ 480 mil),
  `calculateDeputadoOverallScore` (pesos 60/30/5/5),
  `calculateSenatorRelatorScore` (PEC 10, PLP/MPV 5, outros 1; x2, teto 100)
  e `checkStrategicCommissions` (CCJ/CAE/CRE: titular 30, suplente 10).
  Todos viraram KPIs com fonte, metodo, confianca e avisos — nenhum score
  e apresentado como dado oficial.
- `src/services/camara.js`: `getDeputadoRelatorias` como HEURISTICA por
  autoria (1 pagina, itens=100; filtra PARECER/REL/PRC ou ementa com
  "relator"). Exibida somente como "Pareceres/relatorias inferidas por
  autoria (heuristica, nao oficial)". A relatoria OFICIAL de deputado
  continua indisponivel.
- `src/services/senado.js`: `getSenadorRelatorias` com o endpoint REAL
  (`/senador/{id}/relatorias?ano=`, `MateriasRelatadas.Materia`), marcado
  como "a validar contra a API oficial" ate teste ao vivo.
- `src/pages/DnaPoliticoPage.jsx`: 9 partidos a mais na tabela
  (MISSÃO, NOVO, PODE, PSB, REDE, PCdoB, CIDADANIA, PV, PRD) com valores
  estimados iniciais a revisar; busca paginada ate 513 deputados (antes:
  200) via `cachedJsonFetch`; rotulo honesto "afinidade ideologica
  estimada por partido" em toda a pagina.
- `src/pages/RoadmapPage.jsx`: "Cobertura de 100% dos dados federais"
  passou de `concluido` para `parcial/em andamento` (Senado parcial).

### Descartado

- `appolitica` e `APPolitica`: duplicatas com DNA aleatorio (`Math.random`).
- Frontend do `appfinal`: duplicata mais antiga, sem as camadas de
  honestidade de dados.
- `plugins/visual-editor/`, `dist/`, `tmp/` e `.env.local` (vazado — jamais
  copiado) do FISCALIZA original. O `.git` original tambem nao foi copiado
  (o historico contem o `.env.local` vazado).
- O score geral de deputado, que estava removido por falta de base
  auditavel, voltou como KPI PARCIAL de confianca BAIXA, porque o
  componente de producao inclui relatorias inferidas por heuristica — o
  aviso viaja no KPI. O score geral de senador continua indisponivel.

### Backend Express do appfinal: decisao

NAO incorporado ao deploy. Ver
`docs-referencia/appfinal-backend/README.md`: o `index.js` da raiz esta
quebrado (importa `./routes` inexistentes), o frontend usa
`localhost:8000` fixo, `analytics.js` esta vazio e `apiClient.js` e orfao.
Foram copiados APENAS como referencia documental `votacoes.js` (DNA por
votos reais + Laplace), `kpis.js` e `senadores.js` (endpoint autorias).
O DNA por votos reais fica para a fase 2 (exige backend/serverless).

## Formato obrigatorio de KPI

Todo KPI exibido deve seguir este formato:

```js
{
  label: string,
  value: number | string | null,
  unit?: string,
  status: 'available' | 'unavailable' | 'partial' | 'error',
  sourceName: string,
  sourceUrl: string,
  fetchedAt: string,
  updatedAt?: string | null,
  confidenceLevel: 'high' | 'medium' | 'low',
  calculationMethod: string,
  explanationForCitizen: string,
  warnings: string[]
}
```

O componente `TrustMetricCard` mostra fonte, data da consulta, confianca, metodo de calculo e explicacao para o cidadao.

## Fontes oficiais usadas

### Camara dos Deputados

Fonte: `https://dadosabertos.camara.leg.br`

Fonte complementar de moradia: `https://www.camara.leg.br/moradia/detalhamento`

Usado no projeto:

- Lista de deputados em exercicio.
- A lista de deputados ativos usa `/api/v2/deputados` sem `idLegislatura`, para evitar contar suplentes/ex-parlamentares que passaram pela legislatura.
- Detalhes de deputado.
- Despesas CEAP por deputado e ano.
- Proposicoes por autor e ano.
- Eventos registrados do deputado.
- Discursos registrados.
- Votacoes do deputado, quando o endpoint retornar dados.
- Portal oficial de imoveis funcionais e auxilio-moradia para checar regalias de moradia.

### Senado Federal

Fonte: `https://legis.senado.leg.br/dadosabertos`

Usado no projeto:

- Lista de senadores em exercicio.
- Detalhes de senador.

Dados individuais de relatorias, votacoes, despesas e discursos do Senado
ficam como indisponiveis nesta integracao quando a fonte nao retorna uma
resposta confirmavel. Excecao: relatorias de senador usam o endpoint real
(`/senador/{id}/relatorias`), exibidas com score parcial e aviso de
"a validar contra a API oficial".

## KPIs implementados

### Deputados

- Total gasto no ano.
- Media mensal de gastos.
- Quantidade de despesas.
- Maior fornecedor.
- Maiores categorias de despesa.
- Evolucao mensal de gastos.
- Media nacional de gastos, quando o cache anual estiver completo.
- Media estadual de gastos, quando o cache anual estiver completo.
- Ranking nacional/estadual de gastos, quando houver pelo menos 450 deputados sincronizados no ano.
- Pagina publica `/rankings` com filtros por ano, estado, partido e busca por nome.
- Ordenacao de rankings por maiores e menores gastos.
- Recortes de ranking por categoria sensivel da CEAP, como combustivel, passagens, veiculos, hospedagem, alimentacao, divulgacao e consultorias.
- Pagina publica `/alertas` com pontos de atencao responsaveis.
- Painel de pontos de atencao dentro do perfil individual do deputado.
- Selo de austeridade verificada, concedido somente quando a CEAP nao mostra carro alugado/fretado e o portal oficial da Camara informa ausencia de imovel funcional ou auxilio-moradia.
- Painel de despesas sensiveis da CEAP, agrupando categorias como veiculos, combustivel, passagens, hospedagem, alimentacao, divulgacao e consultorias.
- Comparacao lado a lado em `/comparar`, incluindo KPIs auditaveis e recorte de despesas sensiveis por deputado.
- Proposicoes de autoria encontradas.
- Projetos legislativos por tipo seguro: PL, PLP, PEC e MPV.
- Atividades registradas.
- Discursos registrados.
- Votos nominais registrados, quando a API retorna dados.
- Pareceres/relatorias inferidas por autoria (heuristica, nao oficial):
  contagem parcial de confianca baixa, nunca "relatorias aprovadas".
- Score de producao legislativa (PL/PLP 20, PEC 60, MPV 30, relatoria
  inferida 40, /300), eficiencia de gastos (teto R$ 480 mil) e score geral
  (60/30/5/5) — KPIs parciais calculados pelo FISCALIZA, nao dados oficiais.
- Indice de Fiscalizacao Cidada.

### Senado

- Relatorias: contagem e score parcial (PEC 10, PLP/MPV 5, outros 1; x2,
  teto 100) sobre o endpoint real do Senado, com aviso de "a validar
  contra a API oficial".
- Votacoes, despesas e discursos aparecem como indisponiveis quando a
  fonte individual nao e confirmada.
- O perfil ainda mostra dados cadastrais oficiais do senador.

## KPIs indisponiveis por seguranca

- Faltas em votacoes: nao e calculado sem denominador oficial de votacoes esperadas.
- Presenca parlamentar percentual: nao e calculada quando so ha eventos/votos isolados.
- Relatorias aprovadas de deputado: nao e inferida por autoria. O que
  existe e a contagem separada "Pareceres/relatorias inferidas por
  autoria (heuristica, nao oficial)", com status parcial e confianca baixa.
- Proposicoes aprovadas: nao e exibida sem confirmacao por tramitacao/votacao.
- Rankings nacionais/estaduais de gasto: ficam indisponiveis ate o admin sincronizar uma base anual com pelo menos 450 deputados.

## Indice de Fiscalizacao Cidada

O indice e calculado pelo FISCALIZA, nao pela Camara ou pelo Senado.

Ele combina:

- Gastos auditaveis.
- Producao legislativa encontrada.
- Atividades registradas.
- Votacoes registradas.
- Transparencia dos dados disponiveis.

O card sempre informa que e um indicador calculado e deve ser usado como ponto de partida, nao como acusacao.

## Backend gratuito opcional com Supabase

O formulario `/corrigir` funciona em dois modos:

- Sem Supabase: abre um e-mail preenchido.
- Com Supabase Free: salva a correcao na tabela `correcoes`.

Para ativar:

1. Crie um projeto gratuito em `https://supabase.com`.
2. Abra o SQL Editor.
3. Execute o arquivo `supabase/schema.sql`.
4. Copie `.env.example` para `.env.local`.
5. Preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
6. No Supabase, abra Authentication > Users e crie seu usuario administrador.
7. Autorize seu e-mail:

```sql
insert into public.admin_users (email)
values ('seu-email@exemplo.com')
on conflict (email) do nothing;
```

8. Reinicie `npm run dev`.

Nunca coloque a `service_role key` no front-end. Use apenas a chave `anon public`.

## Painel admin

Rota: `/admin`

Permite:

- Ler correcoes enviadas.
- Marcar como `em_analise`.
- Recusar.
- Validar e publicar uma metrica em `metricas_validadas`.
- Sincronizar resumos anuais de despesas de deputados em `deputado_ano_resumos`.

Rota publica:

- `/dados-validados`
- `/rankings`
- `/alertas`

Esses dados sao revisados manualmente e ficam separados das APIs oficiais.

### Cache de rankings

No `/admin`, use `Sincronizar ano` para preencher `deputado_ano_resumos`.

Esse processo:

- busca a lista oficial de deputados;
- consulta as despesas CEAP de cada deputado no ano;
- salva total gasto, media mensal, quantidade de despesas, maior fornecedor e categorias;
- salva o detalhamento de categorias com valor e quantidade de registros;
- permite calcular media nacional, media estadual e ranking sem consultar toda a Camara em cada visita.

O ranking publico so aparece como confiavel quando a base tiver pelo menos 450 deputados sincronizados para o ano.

Na pagina `/rankings`, se a base estiver abaixo desse minimo, o site mostra aviso de base parcial e trata a lista como consulta filtrada, nao como ranking nacional definitivo.

A pagina tambem permite selecionar um recorte de categoria CEAP. Exemplo: combustivel, veiculos, passagens ou divulgacao. Nesse modo, o ranking mostra apenas deputados com valor naquela categoria, informa quanto isso representa do gasto anual e preserva a fonte original da Camara.

Se o ano foi sincronizado antes desta funcionalidade, o valor do recorte pode aparecer, mas a quantidade de registros pode ficar como `Nao informado`. Para preencher a contagem, sincronize o ano novamente no painel admin.

### Pontos de atencao

A pagina `/alertas` usa a mesma base anual para mostrar sinais que merecem leitura da fonte oficial. Ela nao acusa irregularidade.

Hoje ela destaca:

- concentracao de 40% ou mais das despesas no maior fornecedor;
- gasto acima de 50% da media da base sincronizada, somente quando ha base nacional suficiente.
- categoria sensivel com peso alto dentro das despesas do proprio parlamentar, como combustivel, veiculos, passagens, hospedagem, alimentacao, divulgacao ou consultorias.

Cada ponto exibe fonte, explicacao e metodo de calculo.

O perfil individual do deputado tambem exibe estes pontos na aba de gastos. Quando nenhum criterio e acionado, o site mostra isso explicitamente.

Os alertas por categoria sensivel usam limites minimos de valor e percentual para evitar destacar gastos pequenos. Eles continuam sendo triagem: servem para orientar a leitura da fonte oficial, nao para afirmar irregularidade.

### Selo de austeridade verificada

O selo aparece no perfil individual do deputado.

Ele e concedido somente quando as duas checagens oficiais passam:

- Despesas CEAP do ano consultado nao contem categoria de locacao ou fretamento de veiculos automotores.
- Portal oficial de Imoveis Funcionais e Auxilio-Moradia da Camara informa `Nenhum beneficio`.

Se a CEAP estiver parcial, se o portal de moradia falhar ou se a pagina oficial nao permitir conclusao clara, o selo fica como `Em analise`.

Se alguma dessas regalias for encontrada, o selo fica como `Nao concedido`. Isso nao indica irregularidade; apenas informa que o criterio do selo nao foi atendido.

### Despesas sensiveis da CEAP

Na aba de gastos do perfil, o FISCALIZA destaca categorias de maior interesse publico:

- locacao ou fretamento de veiculos automotores;
- combustiveis e lubrificantes;
- passagens aereas;
- hospedagem;
- alimentacao;
- divulgacao da atividade parlamentar;
- consultorias, pesquisas e trabalhos tecnicos.

Esse painel usa somente o campo `tipoDespesa` retornado pelos Dados Abertos da Camara. Ele mostra valor, quantidade de registros, participacao no total anual e exemplos de fornecedores retornados pela API.

O painel nao acusa irregularidade. Ele serve para orientar a leitura das notas e fornecedores.

### Comparacao lado a lado

A rota `/comparar` permite selecionar dois deputados e um ano. A tela consulta as fontes oficiais da Camara para cada parlamentar e mostra:

- projetos legislativos encontrados;
- total gasto e media mensal;
- atividades e votos nominais registrados, quando retornados pela API;
- recorte de despesas sensiveis da CEAP.

A comparacao nao define quem e melhor ou pior. Ela organiza perguntas de fiscalizacao: onde cada um declarou mais despesa, quais categorias aparecem e quais dados oficiais continuam limitados.

## Limitacoes conhecidas

- Esta copia ainda nao tem backend Express ativo; o papel de backend leve e feito por Vite/Vercel rewrites e Supabase opcional.
- Comparativos de media estadual/nacional exigem sincronizacao agregada para nao sobrecarregar a API oficial.
- Selo de austeridade depende do portal oficial de moradia da Camara; quando a pagina nao puder ser lida com seguranca, a conclusao fica em analise.
- Painel de despesas sensiveis depende do nome das categorias CEAP retornadas pela Camara; se a Camara mudar nomes de categorias, o agrupamento deve ser revisado.
- Senado tem integracoes individuais conservadoras: se a fonte nao for confirmada, a tela mostra indisponivel.
- Relatorias de senador usam endpoint real, mas ainda sem teste ao vivo
  nesta copia: exibidas com confianca media e aviso de validacao pendente.
- `checkStrategicCommissions` (CCJ/CAE/CRE) existe como calculo, mas
  nenhuma tela o usa: nao ha fetch de comissoes em nenhum repositorio.
- Os valores de perfil ideologico dos 9 partidos adicionados ao DNA
  (MISSÃO, NOVO, PODE, PSB, REDE, PCdoB, CIDADANIA, PV, PRD) sao
  estimativas iniciais a revisar, nao dados oficiais.
- A data `fetchedAt` representa o momento em que o FISCALIZA consultou ou calculou o dado.

## Debug comum

- Tela vazia de dados da Camara: confira se o proxy `/api/camara` esta ativo no Vite ou Vercel.
- Selo de austeridade sempre em analise: confira se o proxy `/api/camara-portal` esta ativo e se a pagina oficial de moradia da Camara responde.
- Admin nao carrega correcoes: rode `supabase/schema.sql` e confira se seu e-mail esta em `admin_users`.
- Sincronizacao termina com `0 salvos / 453 falhas`: rode novamente `supabase/schema.sql`, confirme seu e-mail em `admin_users`, saia do `/admin`, entre de novo e tente sincronizar novamente.
- Correcoes nao salvam: confira `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
- Build com aviso de Browserslist: e aviso de base de navegadores desatualizada, nao quebra o site.

## Politica de confiabilidade

O FISCALIZA nao deve:

- Usar `Math.random` para KPI.
- Mostrar mock como dado real.
- Chamar proposta apresentada de proposta aprovada.
- Chamar ausencia de voto de falta.
- Acusar crime.
- Exibir ranking sem metodologia e fonte.

## Correcoes de filiacao partidaria

Quando o cache local ou a API intermediaria retorna partido antigo, o FISCALIZA pode aplicar uma correcao explicita apenas com fonte oficial. Exemplo atual:

- Kim Kataguiri (`204536`): `MISSÃO`, conforme perfil oficial da Camara.

Essas correcoes ficam em `src/lib/party-corrections.js` e devem sempre apontar para uma fonte verificavel.
