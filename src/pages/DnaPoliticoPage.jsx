import React, { useState } from 'react';
import { Helmet } from 'react-helmet';
import { motion } from 'framer-motion';
import { Dna, ArrowRight, CheckCircle, RefreshCw, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { cachedJsonFetch } from '@/services/http';

const DnaPoliticoPage = () => {
  const [step, setStep] = useState('intro'); // intro, quiz, results
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState({});
  const [results, setResults] = useState([]);
  const [loadingResults, setLoadingResults] = useState(false);

  const questions = [
    { id: 'q1', text: 'Você é a favor da privatização de todas as empresas estatais?' },
    { id: 'q2', text: 'O porte de armas para cidadãos comuns deveria ser ampliado?' },
    { id: 'q3', text: 'Você concorda com a redução da maioridade penal?' },
    { id: 'q4', text: 'O agronegócio deve ter menos restrições ambientais para expandir?' },
    { id: 'q5', text: 'Você apoia uma reforma tributária que unifique impostos e reduza a carga total?' },
    { id: 'q6', text: 'O ensino domiciliar (homeschooling) deve ser legalizado no Brasil?' },
    { id: 'q7', text: 'Você é a favor de mandatos políticos com limite de uma reeleição?' },
    { id: 'q8', text: 'O Estado deve intervir para controlar os preços de combustíveis e alimentos?' },
    { id: 'q9', text: 'Você concorda com a legalização do aborto?' },
    { id: 'q10', text: 'A exploração de minérios em terras indígenas deveria ser permitida?' },
  ];

  // Mapeamento ideológico por partido (escala: 1=esquerda, 5=direita)
  // ATENCAO — ESTIMATIVA, NAO VOTACAO REAL: estes valores comparam as
  // respostas do usuario com um perfil ideologico ESTIMADO do partido.
  // O resultado e "afinidade ideologica estimada por partido" e NAO prova
  // que o parlamentar vota como o usuario. O DNA por votos reais depende
  // de backend (fase 2 — ver docs-referencia/appfinal-backend/README.md).
  // Os 9 partidos abaixo (mesclagem 09/12/2026) receberam valores
  // ESTIMADOS iniciais no mesmo padrao 1-5, a revisar — nao sao dados
  // oficiais. A grafia 'MISSAO' (sem acento) existe como alias porque a
  // API da Camara pode devolver as duas formas; o FISCALIZA corrige
  // Kim Kataguiri (204536) para 'MISSÃO' em src/lib/party-corrections.js.
  const perfilPartido = {
    'PL':           { q1:5, q2:5, q3:5, q4:5, q5:5, q6:5, q7:3, q8:1, q9:1, q10:5 },
    'PP':           { q1:4, q2:4, q3:5, q4:5, q5:4, q6:4, q7:3, q8:2, q9:1, q10:5 },
    'REPUBLICANOS': { q1:4, q2:4, q3:4, q4:4, q5:4, q6:4, q7:3, q8:2, q9:1, q10:4 },
    'UNIÃO':        { q1:4, q2:3, q3:4, q4:4, q5:4, q6:3, q7:3, q8:2, q9:2, q10:4 },
    'MDB':          { q1:3, q2:2, q3:3, q4:3, q5:3, q6:3, q7:3, q8:3, q9:3, q10:3 },
    'PSD':          { q1:3, q2:2, q3:3, q4:4, q5:3, q6:3, q7:3, q8:3, q9:2, q10:4 },
    'PT':           { q1:1, q2:1, q3:1, q4:2, q5:2, q6:1, q7:4, q8:5, q9:5, q10:1 },
    'PSOL':         { q1:1, q2:1, q3:1, q4:1, q5:2, q6:1, q7:5, q8:5, q9:5, q10:1 },
    'PDT':          { q1:2, q2:1, q3:2, q4:2, q5:3, q6:2, q7:4, q8:4, q9:4, q10:2 },
    'PSDB':         { q1:4, q2:2, q3:3, q4:3, q5:4, q6:3, q7:4, q8:2, q9:3, q10:3 },
    'AVANTE':       { q1:3, q2:2, q3:3, q4:3, q5:3, q6:3, q7:4, q8:3, q9:3, q10:3 },
    'SOLIDARIEDADE':{ q1:3, q2:3, q3:4, q4:4, q5:3, q6:3, q7:3, q8:3, q9:2, q10:4 },
    // --- Partidos adicionados na mesclagem (valores ESTIMADOS a revisar) ---
    'MISSÃO':       { q1:5, q2:4, q3:4, q4:3, q5:5, q6:4, q7:5, q8:1, q9:2, q10:3 },
    'MISSAO':       { q1:5, q2:4, q3:4, q4:3, q5:5, q6:4, q7:5, q8:1, q9:2, q10:3 },
    'NOVO':         { q1:5, q2:3, q3:3, q4:4, q5:5, q6:3, q7:4, q8:1, q9:2, q10:4 },
    'PODE':         { q1:4, q2:3, q3:4, q4:3, q5:4, q6:3, q7:3, q8:2, q9:2, q10:3 },
    'PSB':          { q1:2, q2:2, q3:2, q4:2, q5:3, q6:2, q7:4, q8:4, q9:4, q10:2 },
    'REDE':         { q1:2, q2:1, q3:2, q4:1, q5:3, q6:2, q7:4, q8:4, q9:5, q10:1 },
    'PCdoB':        { q1:1, q2:1, q3:1, q4:1, q5:2, q6:1, q7:4, q8:5, q9:5, q10:1 },
    'CIDADANIA':    { q1:3, q2:2, q3:3, q4:3, q5:4, q6:3, q7:4, q8:3, q9:3, q10:3 },
    'PV':           { q1:2, q2:1, q3:2, q4:1, q5:3, q6:2, q7:4, q8:4, q9:4, q10:1 },
    'PRD':          { q1:4, q2:3, q3:4, q4:4, q5:4, q6:3, q7:3, q8:2, q9:2, q10:4 },
  };

  const respostaParaEscala = (resposta, perguntaId) => {
    if (resposta === 'abster') return 3;
    const perguntasDireita = ['q1','q2','q3','q4','q5','q6','q10'];
    const perguntasEsquerda = ['q8','q9'];
    if (perguntaId === 'q7') return resposta === 'sim' ? 5 : 1;
    if (perguntasDireita.includes(perguntaId)) return resposta === 'sim' ? 5 : 1;
    if (perguntasEsquerda.includes(perguntaId)) return resposta === 'sim' ? 1 : 5;
    return 3;
  };

  const handleAnswer = (questionId, answer) => {
    const newAnswers = { ...answers, [questionId]: answer };
    setAnswers(newAnswers);
    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion(currentQuestion + 1);
    } else {
      calculateResults(newAnswers);
    }
  };

  const calculateResults = async (finalAnswers) => {
    setLoadingResults(true);
    setStep('results');
    try {
      const perfilUsuario = {};
      questions.forEach(q => {
        perfilUsuario[q.id] = respostaParaEscala(finalAnswers[q.id] || 'abster', q.id);
      });
      const temas = Object.keys(perfilUsuario);

      // Busca TODOS os deputados em exercicio (513 cadeiras) com paginacao,
      // via cachedJsonFetch (cache em memoria + retry). Antes, a busca era
      // um fetch direto limitado a 200 deputados e ignorava o restante.
      const todosDeputados = [];
      for (let pagina = 1; pagina <= 6; pagina += 1) {
        const result = await cachedJsonFetch(
          `/api/camara/api/v2/deputados?ordem=ASC&ordenarPor=nome&itens=100&pagina=${pagina}`,
          { cacheTtlMs: 1000 * 60 * 10, retries: 2, timeoutMs: 12000 }
        );
        if (result.error || !result.data) break;
        const paginaDados = result.data.dados || [];
        todosDeputados.push(...paginaDados);
        if (paginaDados.length < 100 || todosDeputados.length >= 513) break;
      }

      const comAfinidade = todosDeputados
        .filter(dep => perfilPartido[dep.siglaPartido])
        .map(dep => {
          const perfPartido = perfilPartido[dep.siglaPartido];
          const somaDistancias = temas.reduce((acc, tema) => {
            return acc + Math.pow(perfilUsuario[tema] - (perfPartido[tema] || 3), 2);
          }, 0);
          const distanciaMax = temas.length * Math.pow(4, 2);
          const afinidade = Math.round((1 - somaDistancias / distanciaMax) * 100);
          return {
            id: dep.id,
            name: dep.nome,
            party: `${dep.siglaPartido}/${dep.siglaUf}`,
            photo: dep.urlFoto,
            affinity: Math.max(5, Math.min(99, afinidade))
          };
        })
        .sort((a, b) => b.affinity - a.affinity);

      const partidosVisto = new Set();
      const top5 = comAfinidade.filter(dep => {
        const partido = dep.party.split('/')[0];
        if (partidosVisto.has(partido)) return false;
        partidosVisto.add(partido);
        return true;
      }).slice(0, 5);

      setResults(top5.length > 0 ? top5 : comAfinidade.slice(0, 5));
    } catch (error) {
      console.error("Erro ao calcular DNA:", error);
      setResults([]);
    } finally {
      setLoadingResults(false);
    }
  };

  const restartQuiz = () => {
    setAnswers({});
    setCurrentQuestion(0);
    setResults([]);
    setStep('intro');
  };

  const progress = ((currentQuestion + 1) / questions.length) * 100;

  return (
    <>
      <Helmet>
        <title>Meu DNA Político - Fiscaliza, MBL!</title>
        <meta name="description" content="Descubra sua afinidade ideológica estimada por partido. Responda ao quiz e veja o nível de afinidade estimada com os parlamentares — não é o histórico de votação deles." />
      </Helmet>

      <div className="bg-gray-50 text-gray-900 min-h-screen flex flex-col items-center justify-center p-4">
        {step === 'intro' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center max-w-2xl"
          >
            <Dna className="w-20 h-20 mx-auto text-yellow-500 mb-6" />
            <h1 className="text-4xl md:text-5xl font-extrabold mb-4">Descubra o seu DNA Político</h1>
            <p className="text-lg text-gray-600 mb-8">
              Responda a 10 perguntas-chave e revelaremos uma afinidade ideológica estimada por partido com os parlamentares. Este quiz não usa o histórico de votação de ninguém: ele compara suas respostas com um perfil ideológico estimado de cada partido.
            </p>
            <Button size="lg" className="bg-yellow-400 text-black hover:bg-yellow-500 font-bold" onClick={() => setStep('quiz')}>
              Começar o Quiz
              <ArrowRight className="ml-2 w-5 h-5" />
            </Button>
          </motion.div>
        )}

        {step === 'quiz' && (
          <motion.div
            key={currentQuestion}
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -50 }}
            transition={{ duration: 0.5 }}
            className="w-full max-w-2xl bg-white p-8 rounded-lg shadow-xl border border-gray-200"
          >
            <div className="mb-6">
              <p className="text-yellow-500 font-bold mb-2">Pergunta {currentQuestion + 1} de {questions.length}</p>
              <div className="w-full bg-gray-200 rounded-full h-2.5">
                <div className="bg-yellow-400 h-2.5 rounded-full" style={{ width: `${progress}%`, transition: 'width 0.5s ease-in-out' }}></div>
              </div>
            </div>
            <h2 className="text-2xl md:text-3xl font-bold mb-8">{questions[currentQuestion].text}</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Button className="py-6 text-lg bg-green-600 hover:bg-green-700 text-white" onClick={() => handleAnswer(questions[currentQuestion].id, 'sim')}>
                Sim
              </Button>
              <Button className="py-6 text-lg bg-red-600 hover:bg-red-700 text-white" onClick={() => handleAnswer(questions[currentQuestion].id, 'nao')}>
                Não
              </Button>
              <Button variant="outline" className="py-6 text-lg border-gray-300 hover:bg-gray-100" onClick={() => handleAnswer(questions[currentQuestion].id, 'abster')}>
                Abster-se
              </Button>
            </div>
          </motion.div>
        )}

        {step === 'results' && (
          <div className="w-full max-w-4xl">
            {loadingResults ? (
                <div className="flex flex-col items-center justify-center py-20">
                    <Loader2 className="w-16 h-16 text-yellow-500 animate-spin mb-4" />
                    <h2 className="text-2xl font-bold text-gray-700">Calculando compatibilidade...</h2>
                    <p className="text-gray-500">Cruzando suas respostas com o perfil ideológico dos partidos.</p>
                </div>
            ) : (
                <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                >
                    <div className="text-center mb-10">
                    <CheckCircle className="w-20 h-20 mx-auto text-green-500 mb-6" />
                    <h1 className="text-4xl md:text-5xl font-extrabold mb-4">Seu Resultado!</h1>
                    <p className="text-lg text-gray-600">
                        Com base nas suas respostas, estes são os parlamentares com maior afinidade ideológica estimada com você.
                    </p>
                    <div className="mt-4 mx-auto max-w-2xl rounded-lg border border-yellow-200 bg-yellow-50 p-4 text-sm text-yellow-900 text-left">
                      <p className="font-bold">Afinidade ideológica estimada por partido — não é voto real.</p>
                      <p className="mt-1">O percentual compara suas respostas com um perfil ideológico estimado do partido do parlamentar. Ele não usa votações nominais e não prova que o parlamentar vota como você. O DNA por votos reais depende de backend e está previsto para a fase 2.</p>
                    </div>
                    </div>
                    <div className="space-y-4">
                    {results.map((politician, index) => (
                        <motion.div
                        key={politician.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.1 }}
                        className="bg-white p-4 rounded-lg shadow-md border border-gray-200 flex items-center space-x-4"
                        >
                        <span className="text-2xl font-bold text-gray-400 w-8 text-center">{index + 1}</span>
                            <img 
                                className="w-16 h-16 rounded-full object-cover border-2 border-gray-100" 
                                alt={`Foto de ${politician.name}`} 
                                src={politician.photo}
                                onError={(e) => { e.target.src = 'https://www.camara.leg.br/tema/assets/images/foto-deputado-sem-foto.png'; }} 
                            />                  
                        <div className="flex-grow">
                            <Link to={`/politico/${politician.id}`} className="text-lg font-bold hover:text-yellow-500 transition-colors">{politician.name}</Link>
                            <p className="text-sm text-gray-500">{politician.party}</p>
                        </div>
                        <div className="text-right">
                            <p className="text-sm text-gray-500">Afinidade ideológica estimada</p>
                            <p className={`text-2xl font-bold ${politician.affinity > 70 ? 'text-green-500' : politician.affinity < 30 ? 'text-red-500' : 'text-yellow-500'}`}>
                            {politician.affinity}%
                            </p>
                        </div>
                        </motion.div>
                    ))}
                    </div>
                    <div className="text-center mt-10">
                    <Button size="lg" variant="outline" className="border-yellow-400 text-yellow-500 hover:bg-yellow-400 hover:text-black font-bold" onClick={restartQuiz}>
                        <RefreshCw className="mr-2 w-5 h-5" />
                        Refazer o Quiz
                    </Button>
                    </div>
                </motion.div>
            )}
          </div>
        )}
      </div>
    </>
  );
};

export default DnaPoliticoPage;