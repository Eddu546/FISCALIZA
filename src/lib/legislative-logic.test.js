import { describe, expect, it } from 'vitest';
import {
  buildDeputadoMetrics,
  buildFiscalizationIndex,
  buildSenadorMetrics,
  calculateDeputadoGastos,
  calculateDeputadoOverallScore,
  calculateDeputadoProducaoLegislativa,
  calculateDeputadoRelatorScore,
  calculateSenatorRelatorScore,
  checkStrategicCommissions,
  getTopSupplier,
  groupExpensesByMonth,
  groupExpensesByType,
} from '@/lib/legislative-logic';
import { isDisplayableKpi } from '@/lib/data-quality';

const despesas = [
  {
    valorLiquido: '100.50',
    tipoDespesa: 'COMBUSTIVEIS',
    nomeFornecedor: 'Posto A',
    dataDocumento: '2024-01-10',
  },
  {
    valorLiquido: '200.00',
    tipoDespesa: 'DIVULGACAO',
    nomeFornecedor: 'Grafica B',
    dataDocumento: '2024-02-12',
  },
  {
    valorLiquido: '300.00',
    tipoDespesa: 'DIVULGACAO',
    nomeFornecedor: 'Grafica B',
    dataDocumento: '2024-02-20',
  },
];

describe('legislative KPI calculations', () => {
  it('calcula total, media mensal e quantidade de despesas com fonte rastreavel', () => {
    const metrics = buildDeputadoMetrics({ despesas, fetchedAt: '2026-05-23T12:00:00.000Z' });

    expect(metrics.totalGastoAno.value).toBeCloseTo(600.5);
    expect(metrics.mediaMensalGasto.value).toBeCloseTo(300.25);
    expect(metrics.quantidadeDespesas.value).toBe(3);
    expect(metrics.totalGastoAno.sourceName).toContain('Camara');
    expect(metrics.totalGastoAno.calculationMethod).toContain('Soma');
    expect(isDisplayableKpi(metrics.totalGastoAno)).toBe(true);
  });

  it('agrupa despesas por categoria e por mes sem criar dados artificiais', () => {
    expect(groupExpensesByType(despesas)).toEqual([
      { name: 'DIVULGACAO', value: 500 },
      { name: 'COMBUSTIVEIS', value: 100.5 },
    ]);

    expect(groupExpensesByMonth(despesas)).toEqual([
      { month: '2024-01', value: 100.5 },
      { month: '2024-02', value: 500 },
    ]);
  });

  it('identifica maior fornecedor por soma real de despesas', () => {
    expect(getTopSupplier(despesas)).toMatchObject({
      name: 'Grafica B',
      value: 500,
      count: 2,
    });
  });

  it('mantem relatorias e presenca indisponiveis quando nao ha fonte segura', () => {
    const metrics = buildDeputadoMetrics({});

    expect(metrics.relatorias.status).toBe('unavailable');
    expect(metrics.presenca.status).toBe('unavailable');
    expect(metrics.relatorias.value).toBeNull();
    expect(metrics.presenca.value).toBeNull();
  });

  it('cria indice calculado com aviso de que nao e dado oficial', () => {
    const metrics = buildDeputadoMetrics({ despesas, proposicoes: [{ siglaTipo: 'PL' }] });
    const index = buildFiscalizationIndex(metrics);

    expect(index.status).toBe('partial');
    expect(index.sourceName).toContain('FISCALIZA');
    expect(index.warnings.some((warning) => warning.includes('nao pela Camara'))).toBe(true);
  });

  it('mantem relatorias oficiais indisponiveis mas expoe relatorias inferidas com rotulo honesto', () => {
    const inferidas = [
      { id: 1, siglaTipo: 'PARECER', ementa: 'Parecer do relator' },
      { id: 2, siglaTipo: 'REL', ementa: 'Relatorio' },
    ];
    const metrics = buildDeputadoMetrics({ relatoriasInferidas: inferidas, fetchedAt: '2026-05-23T12:00:00.000Z' });

    // A relatoria OFICIAL continua indisponivel: autoria nao vira relatoria.
    expect(metrics.relatorias.status).toBe('unavailable');
    expect(metrics.relatorias.value).toBeNull();

    // A contagem INFERIDA existe, mas so com rotulo honesto, status parcial
    // e confianca baixa — nunca como "relatorias aprovadas".
    expect(metrics.relatoriasInferidas.status).toBe('partial');
    expect(metrics.relatoriasInferidas.value).toBe(2);
    expect(metrics.relatoriasInferidas.label).toContain('inferidas por autoria (heuristica, nao oficial)');
    expect(metrics.relatoriasInferidas.confidenceLevel).toBe('low');
    expect(metrics.relatoriasInferidas.warnings.some((w) => w.includes('Nunca exiba'))).toBe(true);
    expect(isDisplayableKpi(metrics.relatoriasInferidas)).toBe(true);

    const vazio = buildDeputadoMetrics({});
    expect(vazio.relatoriasInferidas.status).toBe('unavailable');
    expect(vazio.relatoriasInferidas.value).toBeNull();
  });
});

describe('scores resgatados do TESTE2V1 (mesclagem 09/12/2026)', () => {
  it('calcula producao legislativa com os pesos originais PL 20/PEC 60/MPV 30/relatoria 40 sobre 300', () => {
    const proposicoes = [
      { siglaTipo: 'PL' },
      { siglaTipo: 'PEC' },
      { siglaTipo: 'MPV' },
    ];
    const relatoriasInferidas = [{ siglaTipo: 'PARECER' }, { siglaTipo: 'REL' }];
    // 20 + 60 + 30 + 2*40 = 190 -> round(190/300*100) = 63
    const kpi = calculateDeputadoProducaoLegislativa(proposicoes, relatoriasInferidas, '2026-05-23T12:00:00.000Z');

    expect(kpi.value).toBe(63);
    expect(kpi.status).toBe('partial');
    expect(kpi.confidenceLevel).toBe('low');
    expect(kpi.breakdown).toMatchObject({ plCount: 1, pecCount: 1, mpCount: 1, relatoriasCount: 2, rawScore: 190 });
    expect(kpi.warnings.some((w) => w.includes('inferidas por autoria'))).toBe(true);
    expect(isDisplayableKpi(kpi)).toBe(true);
  });

  it('calcula score de relator de deputado como 10 pontos por item inferido, com rotulo honesto', () => {
    const kpi = calculateDeputadoRelatorScore(
      [{ siglaTipo: 'PARECER' }, { siglaTipo: 'REL' }, { siglaTipo: 'PRC' }],
      '2026-05-23T12:00:00.000Z'
    );

    expect(kpi.value).toBe(30);
    expect(kpi.label).toContain('inferidas por autoria (heuristica, nao oficial)');
    expect(kpi.status).toBe('partial');
    expect(kpi.confidenceLevel).toBe('low');
    expect(kpi.warnings.some((w) => w.includes('Nunca exiba'))).toBe(true);
  });

  it('calcula eficiencia de gastos contra o teto de R$ 480 mil e fica indisponivel sem despesas', () => {
    // total 120000 -> round((480000-120000)/480000*100) = 75
    const kpi = calculateDeputadoGastos(
      [{ valorLiquido: '120000.00' }],
      '2026-05-23T12:00:00.000Z'
    );

    expect(kpi.value).toBe(75);
    expect(kpi.status).toBe('available');
    expect(kpi.confidenceLevel).toBe('high');
    expect(kpi.breakdown).toMatchObject({ totalGasto: 120000, tetoReferencia: 480000 });
    expect(isDisplayableKpi(kpi)).toBe(true);

    const vazio = calculateDeputadoGastos([]);
    expect(vazio.status).toBe('unavailable');
    expect(vazio.value).toBeNull();
  });

  it('calcula score geral com pesos 60/30/5/5, aceitando KPIs ou scores simples, e fica indisponivel sem componentes', () => {
    const kpi = calculateDeputadoOverallScore(
      { score: 100 },
      { score: 100 },
      { score: 100 },
      { score: 100 },
      '2026-05-23T12:00:00.000Z'
    );

    expect(kpi.value).toBe(100);
    expect(kpi.status).toBe('partial');
    expect(kpi.confidenceLevel).toBe('low');
    expect(kpi.label).toContain('60/30/5/5');
    expect(kpi.warnings.some((w) => w.includes('nao e dado oficial'))).toBe(true);
    expect(kpi.warnings.some((w) => w.includes('inferidas por autoria'))).toBe(true);
    expect(isDisplayableKpi(kpi)).toBe(true);

    // Aceita KPIs do FISCALIZA ({value}) e pesos parciais.
    const parcial = calculateDeputadoOverallScore({ value: 50 }, { value: 50 }, { value: 50 }, { value: 50 });
    expect(parcial.value).toBe(50);

    const vazio = calculateDeputadoOverallScore();
    expect(vazio.status).toBe('unavailable');
    expect(vazio.value).toBeNull();
  });

  it('calcula score de relatorias de senador com PEC 10/PLP-MPV 5/outros 1, x2, teto 100, marcado a validar', () => {
    const relatorias = [
      { IdentificacaoMateria: { SiglaSubtipoMateria: 'PEC' } },
      { IdentificacaoMateria: { SiglaSubtipoMateria: 'PLP' } },
      { IdentificacaoMateria: { SiglaSubtipoMateria: 'PLS' } },
    ];
    // 10 + 5 + 1 = 16 -> min(100, 16*2) = 32
    const kpi = calculateSenatorRelatorScore(relatorias, '2026-05-23T12:00:00.000Z');

    expect(kpi.value).toBe(32);
    expect(kpi.status).toBe('partial');
    expect(kpi.confidenceLevel).toBe('medium');
    expect(kpi.breakdown).toMatchObject({ count: 3 });
    expect(kpi.warnings.some((w) => w.includes('a validar contra a API oficial'))).toBe(true);
    expect(isDisplayableKpi(kpi)).toBe(true);

    const vazio = calculateSenatorRelatorScore([]);
    expect(vazio.status).toBe('unavailable');

    const metrics = buildSenadorMetrics({ relatorias, fetchedAt: '2026-05-23T12:00:00.000Z' });
    expect(metrics.scoreRelatorias.value).toBe(32);
    expect(metrics.relatorias.value).toBe(3);
  });

  it('calcula comissoes estrategicas CCJ/CAE/CRE com titular 30 e suplente 10', () => {
    const comissoes = [
      { Comissao: { SiglaComissao: 'CCJ' }, DescricaoParticipacao: 'Titular' },
      { Comissao: { SiglaComissao: 'CAE' }, DescricaoParticipacao: 'Suplente' },
      { Comissao: { SiglaComissao: 'CDH' }, DescricaoParticipacao: 'Titular' },
    ];
    const kpi = checkStrategicCommissions(comissoes, '2026-05-23T12:00:00.000Z');

    expect(kpi.value).toBe(40);
    expect(kpi.status).toBe('partial');
    expect(kpi.breakdown.papeis).toEqual(['CCJ (Titular)', 'CAE (Suplente)']);
    expect(isDisplayableKpi(kpi)).toBe(true);

    const vazio = checkStrategicCommissions([]);
    expect(vazio.status).toBe('unavailable');
    expect(vazio.value).toBeNull();
  });
});
