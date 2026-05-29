import React from 'react';
import { Helmet } from 'react-helmet';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Search, FileText, DollarSign, ShieldCheck, Scale } from 'lucide-react';
import { Button } from '@/components/ui/button';
import AdBanner from '@/components/AdBanner';

const HomePage = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = React.useState('');

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <Helmet>
        <title>FISCALIZA - Auditoria Cidadã e Transparência Política</title>
      </Helmet>

      {/* Hero Section */}
      <section className="relative pt-20 pb-32 overflow-hidden bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-4xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <span className="inline-flex items-center px-4 py-1.5 rounded-full text-sm font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20 mb-6">
                <ShieldCheck className="w-4 h-4 mr-2" /> Auditoria Legislativa 2.0
              </span>
              <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight mb-6">
                Fiscalize quem <span className="text-blue-400">você elegeu</span>
              </h1>
              <p className="text-xl text-gray-300 mb-10 leading-relaxed">
                Acompanhe despesas, proposicoes, discursos e atividades registradas com fonte e nivel de confianca.
                Dados oficiais transformados em informacao auditavel para o cidadao.
              </p>
              
              <form onSubmit={handleSearch} className="max-w-xl mx-auto relative mb-10">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Busque por deputado ou senador..."
                  className="w-full bg-white text-gray-900 border-0 rounded-full py-4 pl-8 pr-36 text-lg shadow-2xl focus:outline-none focus:ring-4 focus:ring-blue-500/50"
                />
                <Button
                  type="submit"
                  size="lg"
                  className="absolute right-2 top-2 bottom-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold px-6"
                >
                  Buscar
                </Button>
              </form>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Button asChild size="lg" className="w-full sm:w-auto h-14 px-8 text-lg font-bold bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-200">
                  <Link to="/deputados">Ver Deputados <ArrowRight className="ml-2 w-5 h-5" /></Link>
                </Button>
                <Button asChild variant="outline" size="lg" className="w-full sm:w-auto h-14 px-8 text-lg font-bold border-2 text-white border-white/20 hover:bg-white/10">
                  <Link to="/comparar"><Scale className="mr-2 w-5 h-5" /> Comparar Parlamentares</Link>
                </Button>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-24 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
              <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mb-6">
                <FileText className="w-6 h-6 text-blue-600" />
              </div>
              <h3 className="text-xl font-bold mb-3">Indicadores auditaveis</h3>
              <p className="text-gray-600">Proposicoes, discursos e atividades aparecem com fonte oficial e aviso quando a leitura e limitada.</p>
            </div>
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
              <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center mb-6">
                <DollarSign className="w-6 h-6 text-green-600" />
              </div>
              <h3 className="text-xl font-bold mb-3">Auditoria de Gastos</h3>
              <p className="text-gray-600">Soma da Cota Parlamentar a partir dos valores liquidos retornados pela API da Camara.</p>
            </div>
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
              <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center mb-6">
                <Scale className="w-6 h-6 text-purple-600" />
              </div>
              <h3 className="text-xl font-bold mb-3">Comparacao responsavel</h3>
              <p className="text-gray-600">Compare dados concretos sem transformar ausencia de registro em acusacao automatica.</p>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 py-12"><AdBanner /></div>
    </div>
  );
};

export default HomePage;
