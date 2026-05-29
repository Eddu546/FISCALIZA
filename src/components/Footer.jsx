import React from 'react';
import { Link } from 'react-router-dom';
import { Github, Twitter, Mail } from 'lucide-react';
import OncaLogo from '@/components/OncaLogo';

const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-slate-900 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="col-span-1 md:col-span-2">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 text-blue-400">
                <OncaLogo />
              </div>
              <span className="text-xl font-bold">FISCALIZA</span>
            </div>
            <p className="text-gray-400 mb-6 max-w-md leading-relaxed">
              Plataforma independente de monitoramento legislativo. Dados oficiais da Câmara dos Deputados e do Senado Federal, atualizados em tempo real.
            </p>
            <div className="flex space-x-4">
              <a href="https://github.com/Eddu546/TESTE2V1" target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-white transition-colors" aria-label="GitHub">
                <Github className="w-5 h-5" />
              </a>
              <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-white transition-colors" aria-label="Twitter">
                <Twitter className="w-5 h-5" />
              </a>
              <a href="mailto:contato@fiscaliza.app" className="text-gray-400 hover:text-white transition-colors" aria-label="E-mail">
                <Mail className="w-5 h-5" />
              </a>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wider mb-4">Plataforma</h3>
            <ul className="space-y-3">
              <li><Link to="/deputados" className="text-gray-400 hover:text-white transition-colors text-sm">Deputados Federais</Link></li>
              <li><Link to="/senadores" className="text-gray-400 hover:text-white transition-colors text-sm">Senadores</Link></li>
              <li><Link to="/analytics" className="text-gray-400 hover:text-white transition-colors text-sm">Painel de Desempenho</Link></li>
              <li><Link to="/rankings" className="text-gray-400 hover:text-white transition-colors text-sm">Rankings Auditaveis</Link></li>
              <li><Link to="/alertas" className="text-gray-400 hover:text-white transition-colors text-sm">Pontos de Atencao</Link></li>
              <li><Link to="/meu-dna" className="text-gray-400 hover:text-white transition-colors text-sm">Meu DNA Político</Link></li>
              <li><Link to="/dados-validados" className="text-gray-400 hover:text-white transition-colors text-sm">Dados Validados</Link></li>
              <li><Link to="/corrigir" className="text-gray-400 hover:text-white transition-colors text-sm">Enviar Correção</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wider mb-4">Sobre</h3>
            <ul className="space-y-3">
              <li><Link to="/sobre" className="text-gray-400 hover:text-white transition-colors text-sm">Sobre o Projeto</Link></li>
              <li><Link to="/roadmap" className="text-gray-400 hover:text-white transition-colors text-sm">Roteiro de Expansão</Link></li>
              <li><a href="https://dadosabertos.camara.leg.br" target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-white transition-colors text-sm">API Câmara dos Deputados</a></li>
              <li><a href="https://legis.senado.leg.br/dadosabertos" target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-white transition-colors text-sm">API Senado Federal</a></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-8 border-t border-slate-700 flex flex-col sm:flex-row justify-between items-center gap-4">
          <p className="text-gray-500 text-sm">&copy; {currentYear} FISCALIZA. Todos os dados são de domínio público.</p>
          <p className="text-gray-600 text-xs">
            Construído com dados abertos da{' '}
            <a href="https://dadosabertos.camara.leg.br" target="_blank" rel="noopener noreferrer" className="underline hover:text-gray-400">Câmara</a>
            {' '}e do{' '}
            <a href="https://legis.senado.leg.br/dadosabertos" target="_blank" rel="noopener noreferrer" className="underline hover:text-gray-400">Senado</a>
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
