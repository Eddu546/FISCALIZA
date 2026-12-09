import { ensureArray } from '@/services/senado';
import { CONFIDENCE_LEVEL, DATA_STATUS, SOURCES, createKpi, unavailableKpi } from '@/lib/data-quality';

export const normalizeText = (text) => {
  if (!text) return '';
  return String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
};

export const formatCurrency = (value) =>
  Number(value || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });

export const formatNumber = (value) => Number(value || 0).toLocaleString('pt-BR');

const parseMoney = (value) => {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const countMonthsWithExpenses = (despesas) => {
  const months = new Set();
  ensureArray(despesas).forEach((despesa) => {
    const date = despesa.dataDocumento || despesa.mes || despesa.ano;
    if (typeof date === 'string' && date.length >= 7) {
      months.add(date.slice(0, 7));
    }
  });
  return Math.max(months.size, 1);
};

/* ========================================================================
   RESGATE TESTE2V1 (mesclagem de 09/12/2026)
   Funcoes puras de pontuacao resgatadas de TESTE2V1/src/lib/legislative-logic.js.
   Os exports publicos abaixo as envolvem no formato KPI do FISCALIZA
   (createKpi, com fonte, metodo e confianca). As formulas sao as originais;
   a honestidade esta no rotulo e na confianca, nao na alteracao dos pesos.
   ======================================================================== */

// Rotulo honesto obrigatorio para qualquer contagem de relatoria de deputado.
// A relatoria de deputado e HEURISTICA (ver getDeputadoRelatorias em
// src/services/camara.js): nunca chame de "relatorias aprovadas".
export const HEURISTIC_REATORIA_LABEL =
  'Pareceres/relatorias inferidas por autoria (heuristica, nao oficial)';

export const HEURISTIC_REATORIA_METHOD =
  'Proposicoes de autoria do deputado (GET /api/v2/proposicoes?idDeputadoAutor={id}&ano={ano}&itens=100, 1 pagina) filtradas por sigla PARECER/REL/PRC ou ementa contendo "relator". Nao confirma que o deputado foi relator nem que houve aprovacao.';

// Producao legislativa de deputado (TESTE2V1): PL/PLP 20, PEC 60, MPV 30,
// relatoria inferida 40; normalizado para 0-100 com 300 pontos como teto
// de referencia ("parlamentar excepcional"). PLP conta como PL (20) na
// formula original — mantido para fidelidade ao resgate.
export const scoreProducaoDeputado = (proposicoes, relatoriasInferidas) => {
  const listaProposicoes = ensureArray(proposicoes);
  const listaRelatorias = ensureArray(relatoriasInferidas);
  const plCount = listaProposicoes.filter((p) => ['PL', 'PLP'].includes(p.siglaTipo)).length;
  const pecCount = listaProposicoes.filter((p) => p.siglaTipo === 'PEC').length;
  const mpCount = listaProposicoes.filter((p) => p.siglaTipo === 'MPV').length;
  const relatoriasCount = listaRelatorias.length;
  const rawScore = plCount * 20 + pecCount * 60 + mpCount * 30 + relatoriasCount * 40;
  const score = Math.min(100, Math.round((rawScore / 300) * 100));
  return {
    score,
    rawScore,
    plCount,
    pecCount,
    mpCount,
    relatoriasCount,
    label: score > 85 ? 'Parlamentar de Elite' : score > 60 ? 'Alta Produtividade' : 'Produtividade Media',
  };
};

// Relatoria de deputado (TESTE2V1): 10 pontos por item inferido, teto 100.
// O item de entrada DEVE ser a lista inferida por autoria (heuristica).
export const scoreRelatorDeputado = (relatoriasInferidas) => {
  const count = ensureArray(relatoriasInferidas).length;
  return { score: Math.min(100, count * 10), count, label: `${count} pareceres/relatorias inferidos` };
};

// Eficiencia de gastos de deputado (TESTE2V1): teto de referencia anual
// de R$ 480 mil. Score 100 quando nao ha gasto registrado — por isso o
// export publico so calcula este KPI quando ha despesas retornadas.
export const TETO_REFERENCIA_GASTOS_ANUAL = 480000;

export const scoreGastosDeputado = (despesas) => {
  const lista = ensureArray(despesas);
  const totalGasto = lista.reduce((acc, d) => acc + (parseFloat(d.valorLiquido) || 0), 0);
  let score = 100;
  if (totalGasto > 0) {
    score = Math.max(0, Math.round(((TETO_REFERENCIA_GASTOS_ANUAL - totalGasto) / TETO_REFERENCIA_GASTOS_ANUAL) * 100));
  }
  return {
    score,
    totalGasto,
    tetoReferencia: TETO_REFERENCIA_GASTOS_ANUAL,
    label: score > 80 ? 'Excelente Economia' : score > 50 ? 'Gasto Controlado' : 'Gasto Elevado',
  };
};

// Score geral de deputado (TESTE2V1): producao 60%, gastos 30%,
// assiduidade 5%, discursos 5%. Aceita KPIs do FISCALIZA ({value}) ou
// objetos simples do TESTE2V1 ({score}).
export const scoreOverallDeputado = (producao, gastos, assiduidade, discursos) => {
  const readScore = (input) => {
    if (!input) return 0;
    if (typeof input.value === 'number') return input.value;
    if (typeof input.score === 'number') return input.score;
    return 0;
  };
  const pScore = readScore(producao);
  const gScore = readScore(gastos);
  const aScore = readScore(assiduidade);
  const dScore = readScore(discursos);
  const overallScore = Math.round(pScore * 0.6 + gScore * 0.3 + aScore * 0.05 + dScore * 0.05);
  return {
    score: overallScore,
    components: { producao: pScore, gastos: gScore, assiduidade: aScore, discursos: dScore },
    label: overallScore > 85 ? 'Parlamentar de Elite' : overallScore > 65 ? 'Bom Desempenho' : 'Desempenho Regular',
  };
};

// Relatoria de senador (TESTE2V1): PEC 10, PLP/MPV 5, outros tipos 1;
// score = min(100, soma * 2). Os dados vem do endpoint REAL do Senado
// (getSenadorRelatorias), mas o endpoint ainda esta "a validar contra a
// API oficial" — o KPI publico carrega esse aviso.
export const scoreRelatorSenador = (materias) => {
  const lista = ensureArray(materias);
  if (lista.length === 0) {
    return { score: 0, resumo: 'Nenhuma relatoria no periodo', destaques: [], count: 0 };
  }
  let rawScore = 0;
  const destaques = [];
  lista.forEach((materia) => {
    const tipo = materia.IdentificacaoMateria?.SiglaSubtipoMateria;
    if (tipo === 'PEC') {
      rawScore += 10;
      destaques.push(materia);
    } else if (tipo === 'PLP' || tipo === 'MPV') {
      rawScore += 5;
      if (destaques.length < 5) destaques.push(materia);
    } else {
      rawScore += 1;
    }
  });
  return {
    score: Math.min(100, rawScore * 2),
    resumo: `${lista.length} materias relatadas`,
    destaques: destaques.slice(0, 4),
    count: lista.length,
  };
};

// Comissoes estrategicas de senador (TESTE2V1): CCJ, CAE e CRE valem
// 30 pontos como titular e 10 como suplente (qualquer outro papel).
// Resgatado como funcao pura; NAO ha fetch de comissoes em nenhum dos
// repositorios (nem TESTE2V1 usava esta funcao nas paginas), entao nenhum
// componente a chama ainda — aguarda integracao de getSenadorComissoes.
export const scoreComissoesEstrategicas = (comissoes) => {
  const lista = ensureArray(comissoes);
  const importantes = ['CCJ', 'CAE', 'CRE'];
  const papeis = [];
  let score = 0;
  lista.forEach((c) => {
    const sigla = c.Comissao?.SiglaComissao;
    const papel = c.DescricaoParticipacao;
    if (importantes.includes(sigla) && papel === 'Titular') {
      score += 30;
      papeis.push(`${sigla} (Titular)`);
    } else if (importantes.includes(sigla)) {
      score += 10;
      papeis.push(`${sigla} (Suplente)`);
    }
  });
  return {
    score: score > 0 ? score : 0,
    label: score > 50 ? 'Alta Influencia' : score > 0 ? 'Influencia Moderada' : 'Baixa Influencia',
    papeis,
  };
};

export const groupExpensesByType = (despesas) => {
  const grouped = ensureArray(despesas).reduce((acc, curr) => {
    const tipo = curr.tipoDespesa || 'Outras despesas';
    const valor = parseMoney(curr.valorLiquido);
    if (valor > 0) acc[tipo] = (acc[tipo] || 0) + valor;
    return acc;
  }, {});

  return Object.entries(grouped)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
};

export const groupExpensesByMonth = (despesas) => {
  const grouped = ensureArray(despesas).reduce((acc, curr) => {
    const date = curr.dataDocumento || '';
    const month = date.length >= 7 ? date.slice(0, 7) : 'Sem data';
    const valor = parseMoney(curr.valorLiquido);
    if (valor > 0) acc[month] = (acc[month] || 0) + valor;
    return acc;
  }, {});

  return Object.entries(grouped)
    .map(([month, value]) => ({ month, value }))
    .sort((a, b) => a.month.localeCompare(b.month));
};

export const getTopSupplier = (despesas) => {
  const grouped = ensureArray(despesas).reduce((acc, curr) => {
    const fornecedor = curr.nomeFornecedor || curr.cnpjCpfFornecedor || 'Fornecedor nao informado';
    const valor = parseMoney(curr.valorLiquido);
    if (valor > 0) {
      acc[fornecedor] = {
        name: fornecedor,
        value: (acc[fornecedor]?.value || 0) + valor,
        count: (acc[fornecedor]?.count || 0) + 1,
      };
    }
    return acc;
  }, {});

  return Object.values(grouped).sort((a, b) => b.value - a.value)[0] || null;
};

export const buildExpenseAlerts = (despesas) => {
  const total = ensureArray(despesas).reduce((acc, item) => acc + parseMoney(item.valorLiquido), 0);
  const topSupplier = getTopSupplier(despesas);
  const warnings = [];

  if (total > 0 && topSupplier && topSupplier.value / total >= 0.4) {
    warnings.push(
      `Ponto de atencao: ${((topSupplier.value / total) * 100).toFixed(1)}% das despesas ficaram concentradas em ${topSupplier.name}.`
    );
  }

  return warnings;
};

const sourceWithFetch = (source, fetchedAt) => ({
  ...source,
  fetchedAt: fetchedAt || new Date().toISOString(),
});

export const buildDeputadoMetrics = ({
  proposicoes = [],
  despesas = [],
  eventos = [],
  discursos = [],
  votacoes = [],
  relatoriasInferidas = [],
  fetchedAt,
} = {}) => {
  const listaProposicoes = ensureArray(proposicoes);
  const listaDespesas = ensureArray(despesas);
  const listaEventos = ensureArray(eventos);
  const listaDiscursos = ensureArray(discursos);
  const listaVotacoes = ensureArray(votacoes);
  const listaRelatoriasInferidas = ensureArray(relatoriasInferidas);
  const camara = sourceWithFetch(SOURCES.camara, fetchedAt);

  const totalGasto = listaDespesas.reduce((acc, d) => acc + parseMoney(d.valorLiquido), 0);
  const months = countMonthsWithExpenses(listaDespesas);
  const mediaMensal = totalGasto / months;
  const categorias = groupExpensesByType(listaDespesas);
  const topSupplier = getTopSupplier(listaDespesas);
  const expenseWarnings = buildExpenseAlerts(listaDespesas);
  const projetosLegislativos = listaProposicoes.filter((p) =>
    ['PL', 'PLP', 'PEC', 'MPV'].includes(p.siglaTipo)
  );
  const proposicoesPorTipo = listaProposicoes.reduce((acc, item) => {
    const tipo = item.siglaTipo || 'Sem tipo';
    acc[tipo] = (acc[tipo] || 0) + 1;
    return acc;
  }, {});
  const atividadesRegistradas = listaEventos.filter((e) => {
    const tipo = normalizeText(e.descricaoTipo || e.descricao || e.titulo);
    return tipo.includes('SESSAO') || tipo.includes('VOTACAO') || tipo.includes('REUNIAO');
  });

  return {
    totalGastoAno: createKpi({
      id: 'totalGastoAno',
      label: 'Total gasto no ano',
      value: totalGasto,
      unit: 'BRL',
      status: listaDespesas.length ? DATA_STATUS.available : DATA_STATUS.unavailable,
      sourceName: camara.sourceName,
      sourceUrl: 'https://dadosabertos.camara.leg.br/api/v2/deputados/{id}/despesas',
      fetchedAt: camara.fetchedAt,
      confidenceLevel: listaDespesas.length ? CONFIDENCE_LEVEL.high : CONFIDENCE_LEVEL.low,
      calculationMethod: 'Soma dos valores liquidos das despesas parlamentares retornadas pela API da Camara para o ano selecionado.',
      explanationForCitizen: `Este parlamentar declarou ${formatCurrency(totalGasto)} em despesas parlamentares neste ano.`,
      warnings: expenseWarnings,
      breakdown: { categorias },
    }),
    mediaMensalGasto: createKpi({
      id: 'mediaMensalGasto',
      label: 'Media mensal de gastos',
      value: listaDespesas.length ? mediaMensal : null,
      unit: 'BRL',
      status: listaDespesas.length ? DATA_STATUS.available : DATA_STATUS.unavailable,
      sourceName: camara.sourceName,
      sourceUrl: 'https://dadosabertos.camara.leg.br/api/v2/deputados/{id}/despesas',
      fetchedAt: camara.fetchedAt,
      confidenceLevel: CONFIDENCE_LEVEL.high,
      calculationMethod: 'Total gasto dividido pela quantidade de meses com despesas registradas no ano consultado.',
      explanationForCitizen: listaDespesas.length
        ? `Isso equivale a aproximadamente ${formatCurrency(mediaMensal)} por mes com despesa registrada.`
        : 'Nao ha despesas retornadas pela fonte oficial para calcular a media mensal.',
      warnings: [],
    }),
    quantidadeDespesas: createKpi({
      id: 'quantidadeDespesas',
      label: 'Quantidade de despesas',
      value: listaDespesas.length,
      unit: 'despesas',
      status: listaDespesas.length ? DATA_STATUS.available : DATA_STATUS.unavailable,
      sourceName: camara.sourceName,
      sourceUrl: 'https://dadosabertos.camara.leg.br/api/v2/deputados/{id}/despesas',
      fetchedAt: camara.fetchedAt,
      confidenceLevel: CONFIDENCE_LEVEL.high,
      calculationMethod: 'Contagem dos registros de despesa retornados pela API da Camara no ano selecionado.',
      explanationForCitizen: `Foram encontrados ${formatNumber(listaDespesas.length)} registros de despesas declaradas.`,
      warnings: [],
    }),
    maiorFornecedor: createKpi({
      id: 'maiorFornecedor',
      label: 'Maior fornecedor',
      value: topSupplier?.name || null,
      unit: 'texto',
      status: topSupplier ? DATA_STATUS.available : DATA_STATUS.unavailable,
      sourceName: camara.sourceName,
      sourceUrl: 'https://dadosabertos.camara.leg.br/api/v2/deputados/{id}/despesas',
      fetchedAt: camara.fetchedAt,
      confidenceLevel: topSupplier ? CONFIDENCE_LEVEL.high : CONFIDENCE_LEVEL.low,
      calculationMethod: 'Agrupamento das despesas por fornecedor e selecao do maior valor somado.',
      explanationForCitizen: topSupplier
        ? `${topSupplier.name} concentrou ${formatCurrency(topSupplier.value)} em despesas declaradas.`
        : 'Nao ha fornecedor suficiente para calcular este indicador.',
      warnings: expenseWarnings,
      breakdown: topSupplier,
    }),
    proposicoes: createKpi({
      id: 'proposicoes',
      label: 'Proposicoes de autoria encontradas',
      value: listaProposicoes.length,
      unit: 'proposicoes',
      status: DATA_STATUS.available,
      sourceName: camara.sourceName,
      sourceUrl: 'https://dadosabertos.camara.leg.br/api/v2/proposicoes?idDeputadoAutor={id}',
      fetchedAt: camara.fetchedAt,
      confidenceLevel: CONFIDENCE_LEVEL.high,
      calculationMethod: 'Contagem das proposicoes retornadas pela API da Camara para o deputado e ano selecionado.',
      explanationForCitizen: `Apresentou ou assinou ${formatNumber(listaProposicoes.length)} propostas retornadas pela API neste ano.`,
      warnings: ['Este numero nao significa que as propostas foram aprovadas.'],
      breakdown: proposicoesPorTipo,
    }),
    projetosLegislativos: createKpi({
      id: 'projetosLegislativos',
      label: 'Projetos legislativos',
      value: projetosLegislativos.length,
      unit: 'projetos',
      status: DATA_STATUS.available,
      sourceName: camara.sourceName,
      sourceUrl: 'https://dadosabertos.camara.leg.br/api/v2/proposicoes?idDeputadoAutor={id}',
      fetchedAt: camara.fetchedAt,
      confidenceLevel: CONFIDENCE_LEVEL.high,
      calculationMethod: 'Recorte das proposicoes cujo tipo e PL, PLP, PEC ou MPV.',
      explanationForCitizen: `${formatNumber(projetosLegislativos.length)} registros sao projetos legislativos como PL, PLP, PEC ou MPV.`,
      warnings: ['Nao mede qualidade, impacto ou aprovacao das propostas.'],
    }),
    atividades: createKpi({
      id: 'atividades',
      label: 'Atividades registradas',
      value: atividadesRegistradas.length,
      unit: 'eventos',
      status: listaEventos.length ? DATA_STATUS.partial : DATA_STATUS.unavailable,
      sourceName: camara.sourceName,
      sourceUrl: 'https://dadosabertos.camara.leg.br/api/v2/deputados/{id}/eventos',
      fetchedAt: camara.fetchedAt,
      confidenceLevel: CONFIDENCE_LEVEL.medium,
      calculationMethod: 'Contagem de eventos oficiais retornados pela agenda da Camara com descricao de sessao, votacao ou reuniao.',
      explanationForCitizen: 'Este indicador considera eventos oficiais registrados na base da Camara. Pode nao representar todas as atividades politicas do parlamentar.',
      warnings: ['Nao confunda atividade registrada com presenca em plenário ou com voto.'],
    }),
    discursos: createKpi({
      id: 'discursos',
      label: 'Discursos registrados',
      value: listaDiscursos.length,
      unit: 'discursos',
      status: listaDiscursos.length ? DATA_STATUS.available : DATA_STATUS.unavailable,
      sourceName: camara.sourceName,
      sourceUrl: 'https://dadosabertos.camara.leg.br/api/v2/deputados/{id}/discursos',
      fetchedAt: camara.fetchedAt,
      confidenceLevel: listaDiscursos.length ? CONFIDENCE_LEVEL.high : CONFIDENCE_LEVEL.low,
      calculationMethod: 'Contagem dos discursos retornados pela API da Camara no periodo consultado.',
      explanationForCitizen: `Foram encontrados ${formatNumber(listaDiscursos.length)} discursos registrados oficialmente.`,
      warnings: [],
    }),
    votacoesNominais: createKpi({
      id: 'votacoesNominais',
      label: 'Votos nominais registrados',
      value: listaVotacoes.length,
      unit: 'votos',
      status: listaVotacoes.length ? DATA_STATUS.partial : DATA_STATUS.unavailable,
      sourceName: camara.sourceName,
      sourceUrl: 'https://dadosabertos.camara.leg.br/api/v2/deputados/{id}/votacoes',
      fetchedAt: camara.fetchedAt,
      confidenceLevel: CONFIDENCE_LEVEL.medium,
      calculationMethod: 'Contagem de registros de votacao nominal retornados para o parlamentar, quando a API disponibiliza esses dados.',
      explanationForCitizen: 'Votacao nominal e aquela em que o voto individual do parlamentar fica registrado.',
      warnings: ['Ausencia de registro de voto nao prova falta sem confirmar o total esperado de votacoes.'],
    }),
    presenca: unavailableKpi({
      id: 'presenca',
      label: 'Presenca parlamentar',
      source: SOURCES.camara,
      fetchedAt: camara.fetchedAt,
      calculationMethod: 'A API consultada nao fornece, nesta tela, um denominador seguro de eventos esperados para calcular percentual de presenca.',
      explanationForCitizen: 'O FISCALIZA nao transforma ausencia de voto ou de evento em falta sem confirmar a regra oficial.',
      warnings: ['Dado indisponivel nesta versao para evitar acusacao sem base.'],
    }),
    relatorias: unavailableKpi({
      id: 'relatorias',
      label: 'Relatorias e pareceres',
      source: SOURCES.camara,
      fetchedAt: camara.fetchedAt,
      calculationMethod: 'Nao foi encontrada uma fonte oficial direta, nesta consulta, que confirme relatorias aprovadas por deputado.',
      explanationForCitizen: 'Relatoria so sera exibida como numero quando houver fonte oficial capaz de confirmar parlamentar, comissao, data e resultado.',
      warnings: ['Nunca tratamos autoria de proposicao como relatoria.'],
    }),
    // HEURISTICA resgatada do TESTE2V1: pareceres/relatorias INFERIDOS por
    // autoria (ver HEURISTIC_REATORIA_METHOD). Exibido SOMENTE com o rotulo
    // honesto abaixo, status parcial e confianca baixa — nunca como
    // "relatorias aprovadas". Quando vazio, fica indisponivel.
    relatoriasInferidas: listaRelatoriasInferidas.length
      ? createKpi({
        id: 'relatoriasInferidas',
        label: HEURISTIC_REATORIA_LABEL,
        value: listaRelatoriasInferidas.length,
        unit: 'proposicoes',
        status: DATA_STATUS.partial,
        sourceName: camara.sourceName,
        sourceUrl: 'https://dadosabertos.camara.leg.br/api/v2/proposicoes?idDeputadoAutor={id}',
        fetchedAt: camara.fetchedAt,
        confidenceLevel: CONFIDENCE_LEVEL.low,
        calculationMethod: HEURISTIC_REATORIA_METHOD,
        explanationForCitizen: `Foram encontradas ${formatNumber(listaRelatoriasInferidas.length)} proposicoes de autoria deste deputado que PARECEM pareceres ou relatorias. Isso nao prova que ele foi relator nem que houve aprovacao.`,
        warnings: [
          'Heuristica, nao dado oficial: nao confirma relatoria nem aprovacao.',
          'Nunca exiba este numero como "relatorias aprovadas".',
        ],
        breakdown: { itens: listaRelatoriasInferidas.slice(0, 12) },
      })
      : unavailableKpi({
        id: 'relatoriasInferidas',
        label: HEURISTIC_REATORIA_LABEL,
        source: SOURCES.camara,
        fetchedAt: camara.fetchedAt,
        calculationMethod: HEURISTIC_REATORIA_METHOD,
        explanationForCitizen: 'A busca heuristica por pareceres/relatorias de autoria nao retornou itens para este deputado e ano.',
        warnings: ['Heuristica, nao dado oficial.'],
      }),
  };
};

export const buildSenadorMetrics = ({ relatorias = [], votacoes = [], despesas = [], discursos = [], fetchedAt } = {}) => {
  const listaRelatorias = ensureArray(relatorias);
  const listaVotacoes = ensureArray(votacoes);
  const listaDespesas = ensureArray(despesas);
  const listaDiscursos = ensureArray(discursos);
  const senado = sourceWithFetch(SOURCES.senado, fetchedAt);

  return {
    relatorias: listaRelatorias.length
      ? createKpi({
        id: 'relatorias',
        label: 'Materias relatadas',
        value: listaRelatorias.length,
        unit: 'materias',
        status: DATA_STATUS.partial,
        sourceName: senado.sourceName,
        sourceUrl: senado.sourceUrl,
        fetchedAt: senado.fetchedAt,
        confidenceLevel: CONFIDENCE_LEVEL.medium,
        calculationMethod: 'Contagem dos registros de relatoria retornados pela fonte do Senado.',
        explanationForCitizen: 'O numero depende da disponibilidade do servico do Senado para relatorias do parlamentar.',
        warnings: ['Nao e usado como ranking definitivo.'],
      })
      : unavailableKpi({
        id: 'relatorias',
        label: 'Relatorias e pareceres',
        source: SOURCES.senado,
        fetchedAt: senado.fetchedAt,
        calculationMethod: 'A fonte consultada nao retornou registros suficientes para confirmar relatorias.',
        explanationForCitizen: 'O FISCALIZA nao cria numero de relatorias sem retorno oficial verificavel.',
      }),
    // Score de relatorias resgatado do TESTE2V1 (PEC 10, PLP/MPV 5, outros
    // 1; score = min(100, soma * 2)) sobre o endpoint REAL do Senado
    // (getSenadorRelatorias). O endpoint esta "a validar contra a API
    // oficial": confianca media e aviso explicito ate teste ao vivo.
    scoreRelatorias: (() => {
      if (!listaRelatorias.length) {
        return unavailableKpi({
          id: 'scoreRelatorias',
          label: 'Score de relatorias (Senado)',
          source: SOURCES.senado,
          fetchedAt: senado.fetchedAt,
          calculationMethod: 'Score de relatorias do Senado (PEC 10, PLP/MPV 5, outros 1; score = min(100, soma * 2)). Sem materias relatadas retornadas, nao ha score.',
          explanationForCitizen: 'Sem materias relatadas retornadas pela fonte do Senado, nao ha score de relatorias para exibir.',
          warnings: ['Endpoint de relatorias do Senado a validar contra a API oficial.'],
        });
      }
      const scored = scoreRelatorSenador(listaRelatorias);
      return createKpi({
        id: 'scoreRelatorias',
        label: 'Score de relatorias (Senado)',
        value: scored.score,
        unit: 'pontos',
        status: DATA_STATUS.partial,
        sourceName: senado.sourceName,
        sourceUrl: senado.sourceUrl,
        fetchedAt: senado.fetchedAt,
        confidenceLevel: CONFIDENCE_LEVEL.medium,
        calculationMethod: 'Score calculado pelo FISCALIZA sobre materias relatadas do Senado: PEC 10 pontos, PLP/MPV 5 pontos, outros tipos 1 ponto; score = min(100, soma * 2).',
        explanationForCitizen: `Score de ${scored.score} pontos a partir de ${scored.count} materias relatadas retornadas pela fonte do Senado.`,
        warnings: [
          'Endpoint de relatorias do Senado a validar contra a API oficial.',
          'Score calculado pelo FISCALIZA, nao e dado oficial.',
        ],
        breakdown: { count: scored.count, resumo: scored.resumo, destaques: scored.destaques },
      });
    })(),
    votacoes: listaVotacoes.length
      ? createKpi({
        id: 'votacoes',
        label: 'Votacoes registradas',
        value: listaVotacoes.length,
        unit: 'votacoes',
        status: DATA_STATUS.partial,
        sourceName: senado.sourceName,
        sourceUrl: senado.sourceUrl,
        fetchedAt: senado.fetchedAt,
        confidenceLevel: CONFIDENCE_LEVEL.medium,
        calculationMethod: 'Contagem dos registros de votacao retornados pelo Senado para o parlamentar.',
        explanationForCitizen: 'Mostra votacoes retornadas pela fonte oficial. Nao deve ser lido como presenca total.',
        warnings: ['Ausencia de votacao retornada nao prova falta.'],
      })
      : unavailableKpi({
        id: 'votacoes',
        label: 'Votacoes registradas',
        source: SOURCES.senado,
        fetchedAt: senado.fetchedAt,
        calculationMethod: 'A fonte consultada nao retornou dados suficientes de votacao individual.',
        explanationForCitizen: 'Sem retorno oficial verificavel, o FISCALIZA mostra o dado como indisponivel.',
      }),
    despesas: unavailableKpi({
      id: 'despesas',
      label: 'Despesas do senador',
      source: SOURCES.senado,
      fetchedAt: senado.fetchedAt,
      calculationMethod: 'A API integrada nesta versao ainda nao fornece soma auditavel de despesas por senador.',
      explanationForCitizen: 'Consulte o Portal da Transparencia do Senado enquanto este dado nao estiver normalizado no FISCALIZA.',
      warnings: listaDespesas.length ? [] : ['Dado indisponivel nesta integracao.'],
    }),
    discursos: createKpi({
      id: 'discursos',
      label: 'Discursos',
      value: listaDiscursos.length || null,
      unit: 'discursos',
      status: listaDiscursos.length ? DATA_STATUS.partial : DATA_STATUS.unavailable,
      sourceName: senado.sourceName,
      sourceUrl: senado.sourceUrl,
      fetchedAt: senado.fetchedAt,
      confidenceLevel: listaDiscursos.length ? CONFIDENCE_LEVEL.medium : CONFIDENCE_LEVEL.low,
      calculationMethod: 'Contagem dos discursos retornados pela fonte oficial, quando disponivel.',
      explanationForCitizen: listaDiscursos.length
        ? `Foram encontrados ${formatNumber(listaDiscursos.length)} discursos retornados pela fonte.`
        : 'A consulta atual nao retornou discursos para exibir com seguranca.',
      warnings: [],
    }),
  };
};

export const filterComplexProjects = (projetos) => {
  const lista = ensureArray(projetos);
  return lista.filter((p) => ['PEC', 'PLP', 'PL', 'MPV'].includes(p.siglaTipo || p.tipo || ''));
};

export const buildFiscalizationIndex = (metrics) => {
  const components = [
    { id: 'gastos', label: 'Gastos auditaveis', weight: 25, score: metrics.totalGastoAno?.status === DATA_STATUS.available ? 80 : 0 },
    { id: 'proposicoes', label: 'Producao legislativa', weight: 25, score: metrics.proposicoes?.status === DATA_STATUS.available ? 70 : 0 },
    { id: 'atividades', label: 'Atividades registradas', weight: 20, score: metrics.atividades?.status !== DATA_STATUS.unavailable ? 60 : 0 },
    { id: 'votacoes', label: 'Votacoes registradas', weight: 15, score: metrics.votacoesNominais?.status !== DATA_STATUS.unavailable ? 60 : 0 },
    { id: 'qualidade', label: 'Transparencia dos dados', weight: 15, score: 70 },
  ];

  const value = Math.round(
    components.reduce((acc, item) => acc + item.score * (item.weight / 100), 0)
  );

  return createKpi({
    id: 'indiceFiscalizacaoCidada',
    label: 'Indice de Fiscalizacao Cidada',
    value,
    unit: 'pontos',
    status: DATA_STATUS.partial,
    sourceName: 'FISCALIZA - metodologia calculada',
    sourceUrl: '/sobre',
    fetchedAt: new Date().toISOString(),
    confidenceLevel: CONFIDENCE_LEVEL.medium,
    calculationMethod: 'Indicador calculado pelo FISCALIZA combinando disponibilidade de dados, despesas auditaveis, proposicoes, atividades e votacoes registradas.',
    explanationForCitizen: 'Este indice e uma sintese para orientar fiscalizacao cidadã. Nao e dado oficial e nao deve ser usado como acusacao.',
    warnings: ['Indicador calculado pelo site, nao pela Camara ou pelo Senado.', 'Use como ponto de partida para analisar os dados detalhados.'],
    breakdown: components,
  });
};

// Resgates do TESTE2V1 envolvidos no formato KPI do FISCALIZA
// (mesclagem de 09/12/2026). Cada KPI carrega fonte, metodo, confianca e
// avisos honestos; nenhum score e apresentado como dado oficial.
export const calculateDeputadoProducaoLegislativa = (proposicoes, relatoriasInferidas, fetchedAt) => {
  const scored = scoreProducaoDeputado(proposicoes, relatoriasInferidas);
  return createKpi({
    id: 'producaoLegislativa',
    label: 'Producao legislativa (score)',
    value: scored.score,
    unit: 'pontos',
    status: DATA_STATUS.partial,
    sourceName: SOURCES.camara.sourceName,
    sourceUrl: 'https://dadosabertos.camara.leg.br/api/v2/proposicoes?idDeputadoAutor={id}',
    fetchedAt: fetchedAt || new Date().toISOString(),
    confidenceLevel: CONFIDENCE_LEVEL.low,
    calculationMethod: `Score do FISCALIZA: PL/PLP 20 pontos, PEC 60, MPV 30, parecer/relatoria inferida 40; normalizado para 0-100 com 300 pontos como referencia. Componente de relatoria: ${HEURISTIC_REATORIA_METHOD}`,
    explanationForCitizen: `Score de ${scored.score} pontos (${scored.label}) a partir de ${scored.plCount} PL/PLP, ${scored.pecCount} PEC, ${scored.mpCount} MPV e ${scored.relatoriasCount} pareceres/relatorias inferidos por autoria.`,
    warnings: [
      'Score calculado pelo FISCALIZA, nao e dado oficial.',
      `Relatorias: ${HEURISTIC_REATORIA_LABEL}.`,
    ],
    breakdown: scored,
  });
};

export const calculateDeputadoRelatorScore = (relatoriasInferidas, fetchedAt) => {
  const scored = scoreRelatorDeputado(relatoriasInferidas);
  return createKpi({
    id: 'relatorScore',
    label: HEURISTIC_REATORIA_LABEL,
    value: scored.score,
    unit: 'pontos',
    status: DATA_STATUS.partial,
    sourceName: SOURCES.camara.sourceName,
    sourceUrl: 'https://dadosabertos.camara.leg.br/api/v2/proposicoes?idDeputadoAutor={id}',
    fetchedAt: fetchedAt || new Date().toISOString(),
    confidenceLevel: CONFIDENCE_LEVEL.low,
    calculationMethod: `10 pontos por parecer/relatoria inferido, teto 100. ${HEURISTIC_REATORIA_METHOD}`,
    explanationForCitizen: `Score de ${scored.score} pontos a partir de ${scored.count} pareceres/relatorias inferidos por autoria — nao sao relatorias aprovadas confirmadas.`,
    warnings: [
      'Heuristica, nao dado oficial: nao confirma relatoria nem aprovacao.',
      'Nunca exiba este numero como "relatorias aprovadas".',
    ],
    breakdown: scored,
  });
};

export const calculateDeputadoGastos = (despesas, fetchedAt) => {
  const lista = ensureArray(despesas);
  if (!lista.length) {
    return unavailableKpi({
      id: 'eficienciaGastos',
      label: 'Eficiencia de gastos (teto R$ 480 mil)',
      source: SOURCES.camara,
      fetchedAt,
      calculationMethod: 'Score de eficiencia de gastos (teto anual de referencia R$ 480 mil). Sem despesas retornadas, nao ha score.',
      explanationForCitizen: 'Sem despesas retornadas pela fonte oficial, nao ha como calcular eficiencia de gastos.',
    });
  }
  const scored = scoreGastosDeputado(lista);
  return createKpi({
    id: 'eficienciaGastos',
    label: 'Eficiencia de gastos (teto R$ 480 mil)',
    value: scored.score,
    unit: 'pontos',
    status: DATA_STATUS.available,
    sourceName: SOURCES.camara.sourceName,
    sourceUrl: 'https://dadosabertos.camara.leg.br/api/v2/deputados/{id}/despesas',
    fetchedAt: fetchedAt || new Date().toISOString(),
    confidenceLevel: CONFIDENCE_LEVEL.high,
    calculationMethod: 'Score de eficiencia de gastos do FISCALIZA: teto anual de referencia R$ 480 mil; score = max(0, (480000 - totalGasto) / 480000 * 100).',
    explanationForCitizen: `Total gasto de ${formatCurrency(scored.totalGasto)} no ano; score de eficiencia ${scored.score} pontos (${scored.label}) frente ao teto de referencia de R$ 480 mil.`,
    warnings: ['Score calculado pelo FISCALIZA, nao e dado oficial.'],
    breakdown: scored,
  });
};

export const calculateDeputadoAssiduity = (eventos) =>
  buildDeputadoMetrics({ eventos }).atividades;

export const calculateDeputadoDiscursos = (discursos) =>
  buildDeputadoMetrics({ discursos }).discursos;

// Score geral de deputado resgatado do TESTE2V1 (pesos 60/30/5/5).
// Antes desta mesclagem, este export retornava "indisponivel" por falta de
// base auditavel. Ele volta agora como KPI PARCIAL de confianca BAIXA,
// porque o componente de producao inclui relatorias INFERIDAS por
// heuristica (ver HEURISTIC_REATORIA_LABEL) — o aviso viaja no KPI e deve
// ser exibido junto ao numero. Nao e dado oficial.
export const calculateDeputadoOverallScore = (producao, gastos, assiduidade, discursos, fetchedAt) => {
  if (!producao && !gastos && !assiduidade && !discursos) {
    return unavailableKpi({
      id: 'overall',
      label: 'Score geral',
      calculationMethod: 'Score geral do FISCALIZA (producao 60%, gastos 30%, assiduidade 5%, discursos 5%). Sem nenhum componente informado, nao ha score.',
      explanationForCitizen: 'O FISCALIZA usa apenas indicadores com fonte e metodo explicados.',
    });
  }
  const scored = scoreOverallDeputado(producao, gastos, assiduidade, discursos);
  return createKpi({
    id: 'overall',
    label: 'Score geral (60/30/5/5)',
    value: scored.score,
    unit: 'pontos',
    status: DATA_STATUS.partial,
    sourceName: 'FISCALIZA - metodologia calculada',
    sourceUrl: '/sobre',
    fetchedAt: fetchedAt || new Date().toISOString(),
    confidenceLevel: CONFIDENCE_LEVEL.low,
    calculationMethod: `Score geral do FISCALIZA: producao legislativa 60%, gastos 30%, assiduidade 5%, discursos 5%. O componente de producao inclui pareceres/relatorias INFERIDOS por autoria (heuristica): ${HEURISTIC_REATORIA_METHOD}`,
    explanationForCitizen: `Score geral de ${scored.score} pontos (${scored.label}). E uma sintese calculada pelo site para orientar fiscalizacao, nao um dado oficial.`,
    warnings: [
      'Score calculado pelo FISCALIZA, nao e dado oficial.',
      `Producao inclui ${HEURISTIC_REATORIA_LABEL}.`,
    ],
    breakdown: scored,
  });
};

export const calculateSenatorRelatorScore = (relatorias, fetchedAt) => {
  const scored = scoreRelatorSenador(relatorias);
  if (!scored.count) {
    return unavailableKpi({
      id: 'scoreRelatorias',
      label: 'Score de relatorias (Senado)',
      source: SOURCES.senado,
      fetchedAt,
      calculationMethod: 'Score de relatorias do Senado (PEC 10, PLP/MPV 5, outros 1; score = min(100, soma * 2)). Sem materias relatadas retornadas, nao ha score.',
      explanationForCitizen: 'Sem materias relatadas retornadas pela fonte do Senado, nao ha score de relatorias para exibir.',
      warnings: ['Endpoint de relatorias do Senado a validar contra a API oficial.'],
    });
  }
  return createKpi({
    id: 'scoreRelatorias',
    label: 'Score de relatorias (Senado)',
    value: scored.score,
    unit: 'pontos',
    status: DATA_STATUS.partial,
    sourceName: SOURCES.senado.sourceName,
    sourceUrl: SOURCES.senado.sourceUrl,
    fetchedAt: fetchedAt || new Date().toISOString(),
    confidenceLevel: CONFIDENCE_LEVEL.medium,
    calculationMethod: 'Score calculado pelo FISCALIZA sobre materias relatadas do Senado: PEC 10 pontos, PLP/MPV 5 pontos, outros tipos 1 ponto; score = min(100, soma * 2).',
    explanationForCitizen: `Score de ${scored.score} pontos a partir de ${scored.count} materias relatadas retornadas pela fonte do Senado.`,
    warnings: [
      'Endpoint de relatorias do Senado a validar contra a API oficial.',
      'Score calculado pelo FISCALIZA, nao e dado oficial.',
    ],
    breakdown: scored,
  });
};

// Comissoes estrategicas de senador (TESTE2V1): CCJ, CAE e CRE — titular
// 30 pontos, suplente 10. Nao ha fetch de comissoes em nenhum repositorio,
// entao este KPI so e calculado quando a lista de participacoes for
// fornecida; sem ela, fica indisponivel.
export const checkStrategicCommissions = (comissoes, fetchedAt) => {
  const lista = ensureArray(comissoes);
  if (!lista.length) {
    return unavailableKpi({
      id: 'comissoesEstrategicas',
      label: 'Comissoes estrategicas (CCJ/CAE/CRE)',
      source: SOURCES.senado,
      fetchedAt,
      calculationMethod: 'CCJ, CAE e CRE: titular 30 pontos, suplente 10 pontos. Sem lista de participacoes em comissoes, nao ha score.',
      explanationForCitizen: 'A participacao em comissoes estrategicas ainda nao esta integrada a esta tela.',
      warnings: ['Aguardando integracao de comissoes do Senado.'],
    });
  }
  const scored = scoreComissoesEstrategicas(lista);
  return createKpi({
    id: 'comissoesEstrategicas',
    label: 'Comissoes estrategicas (CCJ/CAE/CRE)',
    value: scored.score,
    unit: 'pontos',
    status: DATA_STATUS.partial,
    sourceName: SOURCES.senado.sourceName,
    sourceUrl: SOURCES.senado.sourceUrl,
    fetchedAt: fetchedAt || new Date().toISOString(),
    confidenceLevel: CONFIDENCE_LEVEL.medium,
    calculationMethod: 'Score do FISCALIZA: participacao em CCJ, CAE ou CRE — titular 30 pontos, suplente 10 pontos.',
    explanationForCitizen: `Score de ${scored.score} pontos (${scored.label}) em comissoes estrategicas.`,
    warnings: ['Score calculado pelo FISCALIZA, nao e dado oficial.'],
    breakdown: scored,
  });
};

export const calculateSenatorAssiduity = (votacoes) =>
  buildSenadorMetrics({ votacoes }).votacoes;

export const calculateSenatorGastos = (despesas) =>
  buildSenadorMetrics({ despesas }).despesas;

export const calculateSenatorDiscursos = (discursos) =>
  buildSenadorMetrics({ discursos }).discursos;

export const calculateSenatorOverallScore = () =>
  unavailableKpi({
    id: 'overall',
    label: 'Score geral',
    calculationMethod: 'O score geral antigo foi removido por falta de base auditavel.',
    explanationForCitizen: 'O FISCALIZA usa apenas indicadores com fonte e metodo explicados.',
  });
