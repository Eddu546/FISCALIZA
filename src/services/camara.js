import { cachedJsonFetch } from '@/services/http';
import { applyPartyCorrectionToDeputadoInfo, applyPartyCorrectionToDeputy } from '@/lib/party-corrections';

const BASE_URL = '/api/camara';
const CAMARA_SOURCE_URL = 'https://dadosabertos.camara.leg.br';

const normalizeEndpoint = (endpoint) => {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return cleanEndpoint.startsWith('/api/v2') ? cleanEndpoint : `/api/v2${cleanEndpoint}`;
};

const fetchCamara = async (endpoint, options = {}) => {
  const cleanEndpoint = normalizeEndpoint(endpoint);
  const urlCompleta = `${BASE_URL}${cleanEndpoint}`;
  const result = await cachedJsonFetch(urlCompleta, {
    cacheTtlMs: options.cacheTtlMs ?? 1000 * 60 * 10,
    retries: options.retries ?? 2,
    timeoutMs: options.timeoutMs ?? 12000,
  });

  if (result.error) {
    console.error(`[CAMARA API] Falha em ${urlCompleta}:`, result.error);
  }

  return {
    ...result,
    sourceName: 'Camara dos Deputados - Dados Abertos',
    sourceUrl: `${CAMARA_SOURCE_URL}${cleanEndpoint}`,
  };
};

export const fetchAllCamaraPages = async (urlBase, maxPages = 5) => {
  let allData = [];
  let fetchedAt = null;
  let sourceUrl = '';
  let page = 1;
  let hasMore = true;

  while (hasMore && page <= maxPages) {
    const separator = urlBase.includes('?') ? '&' : '?';
    const res = await fetchCamara(`${urlBase}${separator}pagina=${page}&itens=100`);
    fetchedAt = fetchedAt || res.fetchedAt;
    sourceUrl = sourceUrl || res.sourceUrl;

    if (res.data?.dados?.length > 0) {
      allData = [...allData, ...res.data.dados];
      page += 1;
    } else {
      hasMore = false;
    }
  }

  allData.__meta = {
    fetchedAt: fetchedAt || new Date().toISOString(),
    sourceName: 'Camara dos Deputados - Dados Abertos',
    sourceUrl,
  };

  return allData;
};

export const getDeputadoInfo = async (id) => {
  if (!id) return null;
  const raw = await fetchCamara(`/deputados/${encodeURIComponent(id)}`);
  const data = applyPartyCorrectionToDeputadoInfo(raw.data?.dados || null);
  if (data) {
    data.__meta = {
      fetchedAt: raw.fetchedAt,
      sourceName: raw.sourceName,
      sourceUrl: raw.sourceUrl,
    };
  }
  return data;
};

export const getDeputadoProposicoes = async (id, ano) => {
  if (!id) return [];
  const endpoint = `/proposicoes?idDeputadoAutor=${encodeURIComponent(id)}&ano=${encodeURIComponent(ano)}&itens=100&ordem=DESC&ordenarPor=id`;
  const raw = await fetchCamara(endpoint);
  const data = raw.data?.dados || [];
  data.__meta = { fetchedAt: raw.fetchedAt, sourceName: raw.sourceName, sourceUrl: raw.sourceUrl };
  return data;
};

export const getDeputadoRelatorias = async (id, ano) => {
  console.warn('[CAMARA API] Relatorias de deputados nao sao inferidas por autoria.', { id, ano });
  const data = [];
  data.__meta = {
    fetchedAt: new Date().toISOString(),
    sourceName: 'Camara dos Deputados - Dados Abertos',
    sourceUrl: CAMARA_SOURCE_URL,
    unavailableReason: 'Nao ha endpoint integrado que confirme relatorias aprovadas por deputado nesta tela.',
  };
  return data;
};

export const getDeputadoDespesas = async (id, ano) => {
  if (!id) return [];
  const endpoint = `/deputados/${encodeURIComponent(id)}/despesas?ano=${encodeURIComponent(ano)}&ordem=DESC&ordenarPor=dataDocumento`;
  return fetchAllCamaraPages(endpoint, 8);
};

export const getDeputadoEventos = async (id, ano) => {
  if (!id) return [];
  const endpoint = `/deputados/${encodeURIComponent(id)}/eventos?dataInicio=${ano}-01-01&dataFim=${ano}-12-31&ordem=ASC&ordenarPor=dataHoraInicio`;
  return fetchAllCamaraPages(endpoint, 5);
};

export const getDeputadoDiscursos = async (id, ano) => {
  if (!id) return [];
  const endpoint = `/deputados/${encodeURIComponent(id)}/discursos?dataInicio=${ano}-01-01&dataFim=${ano}-12-31&ordenarPor=dataHoraInicio`;
  const raw = await fetchCamara(endpoint);
  const data = raw.data?.dados || [];
  data.__meta = { fetchedAt: raw.fetchedAt, sourceName: raw.sourceName, sourceUrl: raw.sourceUrl };
  return data;
};

export const getDeputadoVotacoes = async (id, ano) => {
  if (!id) return [];
  const endpoint = `/deputados/${encodeURIComponent(id)}/votacoes?dataInicio=${ano}-01-01&dataFim=${ano}-12-31&itens=100&ordem=DESC`;
  const raw = await fetchCamara(endpoint);
  const data = raw.data?.dados || [];
  data.__meta = { fetchedAt: raw.fetchedAt, sourceName: raw.sourceName, sourceUrl: raw.sourceUrl };
  return data;
};

export const getAllDeputadosList = async () => {
  const endpoint = '/deputados?ordem=ASC&ordenarPor=nome&itens=100';
  const allDeputadosRaw = await fetchAllCamaraPages(endpoint, 8);

  const deputadosMap = new Map();
  allDeputadosRaw.forEach((deputado) => {
    const key = String(deputado.id || '');
    if (key) {
      deputadosMap.set(key, deputado);
    }
  });

  const data = Array.from(deputadosMap.values()).map(applyPartyCorrectionToDeputy);
  data.__meta = {
    ...allDeputadosRaw.__meta,
    sourceUrl: 'https://dadosabertos.camara.leg.br/api/v2/deputados?ordem=ASC&ordenarPor=nome&itens=100',
    activeList: true,
    expectedSeats: 513,
  };
  return data;
};
