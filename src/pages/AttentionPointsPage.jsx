import React, { useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { AlertTriangle, ExternalLink, Filter, Loader2, Search, ShieldAlert } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/legislative-logic';
import {
  buildSpendingAttentionPoints,
  fetchDeputyYearSummaries,
  getAnnualSummaryBaseStatus,
  isAnnualSummaryDatabaseConfigured,
} from '@/services/annualSummaries';
import { SENSITIVE_CEAP_CATEGORIES } from '@/services/benefits';

const levelStyles = {
  high: 'bg-red-50 text-red-700 border-red-200',
  medium: 'bg-yellow-50 text-yellow-700 border-yellow-200',
};

const typeLabels = {
  supplier_concentration: 'Concentracao em fornecedor',
  above_average_spending: 'Acima da media',
  sensitive_category_share: 'Categoria sensivel',
};

const AttentionPointCard = ({ point }) => (
  <Card>
    <CardContent className="p-5">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full border px-2 py-0.5 text-xs font-bold ${levelStyles[point.level] || levelStyles.medium}`}>
              {point.level === 'high' ? 'Atencao alta' : 'Atencao media'}
            </span>
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-bold text-gray-600">
              {typeLabels[point.type] || point.title}
            </span>
            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-700">{point.year}</span>
          </div>

          <div>
            <Link to={`/politico/${point.deputyId}`} className="text-xl font-extrabold text-gray-900 hover:text-blue-600">
              {point.deputyName}
            </Link>
            <p className="text-sm text-gray-500">{point.party || '-'} / {point.state || '-'}</p>
          </div>

          <p className="text-sm text-gray-700 leading-relaxed max-w-3xl">{point.explanation}</p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-lg bg-gray-50 border border-gray-100 p-3">
              <p className="text-xs font-bold uppercase text-gray-500">Valor relacionado</p>
              <p className="font-black text-gray-900">{formatCurrency(point.amount || 0)}</p>
            </div>
            <div className="rounded-lg bg-gray-50 border border-gray-100 p-3">
              <p className="text-xs font-bold uppercase text-gray-500">Total anual</p>
              <p className="font-black text-gray-900">{formatCurrency(point.total || point.amount || 0)}</p>
            </div>
            <div className="rounded-lg bg-gray-50 border border-gray-100 p-3">
              <p className="text-xs font-bold uppercase text-gray-500">Referencia</p>
              <p className="font-black text-gray-900">
                {point.categoryLabel || point.supplier || (point.average ? `Media: ${formatCurrency(point.average)}` : 'Base sincronizada')}
              </p>
              {point.recordCount !== undefined && (
                <p className="mt-1 text-xs text-gray-500">
                  {point.recordCount === null ? 'Registros: nao informado' : `${point.recordCount} registro${point.recordCount === 1 ? '' : 's'}`}
                </p>
              )}
            </div>
          </div>

          <details className="text-xs text-gray-500">
            <summary className="cursor-pointer font-bold text-gray-700">Como foi calculado</summary>
            <p className="mt-1">{point.calculationMethod}</p>
          </details>
        </div>

        {point.sourceUrl && (
          <a
            href={point.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:underline"
          >
            Fonte <ExternalLink className="w-4 h-4" />
          </a>
        )}
      </div>
    </CardContent>
  </Card>
);

const AttentionPointsPage = () => {
  const [year, setYear] = useState('2025');
  const [summaries, setSummaries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [partyFilter, setPartyFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [levelFilter, setLevelFilter] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setMessage('');
      try {
        const result = await fetchDeputyYearSummaries(year);
        if (result.ok) {
          setSummaries(result.data || []);
        } else {
          setSummaries([]);
          setMessage('Supabase ainda nao esta configurado neste ambiente.');
        }
      } catch (error) {
        console.error('Erro ao carregar pontos de atencao:', error);
        setSummaries([]);
        setMessage('Nao foi possivel carregar os pontos de atencao agora.');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [year]);

  const baseStatus = useMemo(() => getAnnualSummaryBaseStatus(summaries), [summaries]);
  const points = useMemo(() => buildSpendingAttentionPoints(summaries), [summaries]);
  const states = useMemo(() => [...new Set(summaries.map((item) => item.uf).filter(Boolean))].sort(), [summaries]);
  const parties = useMemo(() => [...new Set(summaries.map((item) => item.partido).filter(Boolean))].sort(), [summaries]);

  const filteredPoints = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return points
      .filter((point) => !normalizedSearch || point.deputyName.toLowerCase().includes(normalizedSearch))
      .filter((point) => !stateFilter || point.state === stateFilter)
      .filter((point) => !partyFilter || point.party === partyFilter)
      .filter((point) => !typeFilter || point.type === typeFilter)
      .filter((point) => !categoryFilter || point.categoryId === categoryFilter)
      .filter((point) => !levelFilter || point.level === levelFilter);
  }, [categoryFilter, levelFilter, partyFilter, points, search, stateFilter, typeFilter]);

  return (
    <div className="min-h-screen bg-gray-50 pb-16">
      <Helmet>
        <title>Pontos de Atencao - FISCALIZA</title>
      </Helmet>

      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex items-start gap-4">
            <ShieldAlert className="w-10 h-10 text-yellow-600 mt-1" />
            <div>
              <h1 className="text-3xl font-extrabold text-gray-900">Pontos de atencao</h1>
              <p className="mt-2 max-w-3xl text-gray-600">
                Sinais para orientar fiscalizacao cidada. Estes alertas nao acusam irregularidade; eles mostram padroes que merecem leitura da fonte oficial.
              </p>
            </div>
          </div>

          {!isAnnualSummaryDatabaseConfigured && (
            <div className="mt-5 rounded-lg border border-yellow-200 bg-yellow-50 p-4 text-sm text-yellow-800">
              Supabase nao configurado. Esta pagina precisa da tabela publica de resumos anuais.
            </div>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Card className={`mb-6 ${baseStatus.status === 'available' ? 'border-green-200 bg-green-50' : 'border-yellow-200 bg-yellow-50'}`}>
          <CardContent className="p-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-yellow-700 mt-0.5" />
              <div>
                <h2 className="font-bold text-gray-900">{baseStatus.label}</h2>
                <p className="text-sm text-gray-700">{baseStatus.message}</p>
                <p className="mt-1 text-xs text-gray-600">
                  Mesmo com base completa, estes pontos sao indicadores de triagem, nao conclusoes sobre conduta.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="mb-6">
          <CardContent className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
              <div className="relative md:col-span-2">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar deputado..."
                  className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <select value={stateFilter} onChange={(event) => setStateFilter(event.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm">
                <option value="">Todos os estados</option>
                {states.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
              </select>
              <select value={partyFilter} onChange={(event) => setPartyFilter(event.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm">
                <option value="">Todos os partidos</option>
                {parties.map((party) => <option key={party} value={party}>{party}</option>)}
              </select>
              <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm">
                <option value="">Todos os tipos</option>
                {Object.entries(typeLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm">
                <option value="">Todas categorias</option>
                {SENSITIVE_CEAP_CATEGORIES.map((category) => (
                  <option key={category.id} value={category.id}>{category.shortLabel}</option>
                ))}
              </select>
              <select value={levelFilter} onChange={(event) => setLevelFilter(event.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm">
                <option value="">Todos os niveis</option>
                <option value="high">Atencao alta</option>
                <option value="medium">Atencao media</option>
              </select>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {['2023', '2024', '2025', '2026'].map((option) => (
                <Button key={option} size="sm" variant={year === option ? 'default' : 'outline'} onClick={() => setYear(option)}>
                  {option}
                </Button>
              ))}
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSearch('');
                  setStateFilter('');
                  setPartyFilter('');
                  setTypeFilter('');
                  setCategoryFilter('');
                  setLevelFilter('');
                }}
              >
                <Filter className="w-4 h-4 mr-1" />
                Limpar filtros
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-bold uppercase text-gray-500">Pontos encontrados</p>
              <p className="text-2xl font-black text-gray-900">{filteredPoints.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-bold uppercase text-gray-500">Atencao alta</p>
              <p className="text-2xl font-black text-red-700">{filteredPoints.filter((point) => point.level === 'high').length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-bold uppercase text-gray-500">Atencao media</p>
              <p className="text-2xl font-black text-yellow-700">{filteredPoints.filter((point) => point.level === 'medium').length}</p>
            </CardContent>
          </Card>
        </div>

        {message && (
          <div className="mb-5 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
            {message}
          </div>
        )}

        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="w-10 h-10 animate-spin text-blue-600" />
          </div>
        ) : (
          <div className="space-y-4">
            {filteredPoints.slice(0, 150).map((point) => (
              <AttentionPointCard key={point.id} point={point} />
            ))}

            {filteredPoints.length > 150 && (
              <div className="rounded-lg border border-gray-200 bg-white p-4 text-center text-sm text-gray-600">
                Mostrando os 150 primeiros pontos. Use filtros para refinar.
              </div>
            )}

            {filteredPoints.length === 0 && (
              <div className="rounded-xl border border-dashed border-gray-300 bg-white p-12 text-center text-gray-500">
                Nenhum ponto de atencao encontrado para os filtros selecionados.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default AttentionPointsPage;
