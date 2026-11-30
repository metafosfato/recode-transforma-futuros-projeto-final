import { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api } from './api';
import { Catalogo } from './Catalogo';
import { Gestao } from './Gestao';
import './estilos.css';

const vazio = { organizacoes: [], formacoes: [], turmas: [] };

function App() {
  const [gestao, setGestao] = useState(() => location.hash === '#gestao');
  const [dados, setDados] = useState(vazio);
  const [carregando, setCarregando] = useState(true);
  const [falha, setFalha] = useState('');

  const carregar = useCallback(async () => {
    setFalha('');
    setCarregando(true);
    try {
      const [organizacoes, formacoes, turmas] = await Promise.all([
        api('organizacoes'), api('formacoes'), api('turmas'),
      ]);
      setDados({ organizacoes, formacoes, turmas });
    } catch (erro) {
      setFalha(erro.message);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);

  useEffect(() => {
    const trocarPagina = () => {
      if (location.hash === '#gestao') setGestao(true);
      if (location.hash === '#catalogo' || !location.hash) setGestao(false);
    };
    window.addEventListener('hashchange', trocarPagina);
    return () => window.removeEventListener('hashchange', trocarPagina);
  }, []);

  async function salvar(recurso, item, id) {
    let salvo;
    if (id) {
      await api(`${recurso}/${id}`, { metodo: 'PUT', dados: item });
      salvo = { ...item, id };
    } else {
      salvo = await api(recurso, { metodo: 'POST', dados: item });
    }
    setDados(atual => ({
      ...atual,
      [recurso]: id ? atual[recurso].map(linha => linha.id === id ? salvo : linha) : [...atual[recurso], salvo],
    }));
  }

  async function excluir(recurso, id) {
    await api(`${recurso}/${id}`, { metodo: 'DELETE' });
    setDados(atual => ({ ...atual, [recurso]: atual[recurso].filter(linha => linha.id !== id) }));
  }

  return (
    <>
      <a className="pular" href="#conteudo">Pular para o conteúdo</a>
      <header className="topo">
        <div className="limite topo-interno">
          <a className="marca" href="#catalogo" aria-label="Ponte de Aprendizagem, catálogo">
            <span className="marca-sinal" aria-hidden="true" />Ponte<span> de Aprendizagem</span>
          </a>
          <nav aria-label="Navegação principal">
            <a href="#catalogo" aria-current={gestao ? undefined : 'page'}>Catálogo</a>
            <a href="#gestao" aria-current={gestao ? 'page' : undefined}>Gerenciar ofertas</a>
          </nav>
        </div>
      </header>
      <main id="conteudo" tabIndex={-1}>
        {carregando && <p className="limite aviso" role="status">Carregando catálogo…</p>}
        {falha && <div className="limite aviso" role="alert">{falha} <button onClick={carregar}>Tentar novamente</button></div>}
        {!carregando && !falha && (gestao
          ? <Gestao dados={dados} salvar={salvar} excluir={excluir} />
          : <Catalogo dados={dados} />)}
      </main>
      <footer className="limite rodape">
        <span>Ponte de Aprendizagem</span>
        <span>Projeto Transforma Futuros · ODS 4</span>
      </footer>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
