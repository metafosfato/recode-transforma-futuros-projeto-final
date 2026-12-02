import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, registrarTratadorSessaoExpirada } from './api';
import { Cadastro, Entrar } from './Auth';
import { Catalogo, DetalheTurma, hojeSaoPaulo } from './Catalogo';
import { FIXTURES_DEV } from './devFixtures';
import { Gestao } from './Gestao';
import { MinhasInscricoes } from './MinhasInscricoes';
import { PaginaNaoEncontrada } from './PaginaNaoEncontrada';
import './estilos.css';

const vazio = { organizacoes: [], formacoes: [], turmas: [] };
const TAMANHO_PAGINA_CATALOGO = 24;
const ESTADOS_DEV = [
  ['demo', 'Demo'],
  ['worst', 'Worst case'],
  ['empty', 'Empty'],
  ['one', 'One'],
  ['huge', '1,000 rows'],
];

const simplificar = texto => String(texto ?? '').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '');

function chaveAcessoGestao(usuario) {
  if (usuario?.papel !== 'ADMIN' && usuario?.papel !== 'ORGANIZACAO') return null;
  return [usuario.id, usuario.papel, usuario.organizacaoId].join(':');
}

function lerModoDev() {
  if (!import.meta.env.DEV) return 'demo';
  const param = new URLSearchParams(location.search).get('data');
  return ESTADOS_DEV.some(([chave]) => chave === param) ? param : 'demo';
}

function lerRotaAtual() {
  if (location.hash === '#gestao') {
    history.replaceState(null, '', `/gestao${location.search}`);
  } else if (location.hash === '#catalogo') {
    history.replaceState(null, '', `/${location.search}`);
  }
  return `${location.pathname}${location.search}`;
}

function interpretarRota(urlTexto) {
  const url = new URL(urlTexto, location.origin);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const voltar = url.searchParams.get('voltar');
  const tipoParam = url.searchParams.get('tipo');
  const tipoCadastro = tipoParam?.toUpperCase() === 'ORGANIZACAO' ? 'ORGANIZACAO' : 'ALUNO';
  const matchTurma = path.match(/^\/turmas\/(\d+)$/);

  if (path === '/') return { pagina: 'catalogo', turmaId: null, voltar: null, tipoCadastro };
  if (matchTurma) return { pagina: 'turma', turmaId: Number(matchTurma[1]), voltar: null, tipoCadastro };
  if (path === '/entrar') return { pagina: 'entrar', turmaId: null, voltar, tipoCadastro };
  if (path === '/cadastro') return { pagina: 'cadastro', turmaId: null, voltar, tipoCadastro };
  if (path === '/minhas-inscricoes') return { pagina: 'inscricoes', turmaId: null, voltar: null, tipoCadastro };
  if (path === '/gestao') return { pagina: 'gestao', turmaId: null, voltar: null, tipoCadastro };
  return { pagina: 'naoEncontrada', turmaId: null, voltar: null, tipoCadastro };
}

function achatarFixturesParaCatalogo(dados) {
  const formacoes = new Map(dados.formacoes.map(f => [f.id, f]));
  const organizacoes = new Map(dados.organizacoes.map(o => [o.id, o]));
  const hoje = hojeSaoPaulo();

  return dados.turmas.flatMap(turma => {
    const formacao = formacoes.get(turma.formacaoId);
    const org = formacao && organizacoes.get(formacao.organizacaoId);
    const orgStatus = org?.status ?? 'APROVADA';
    if (!formacao || !org || orgStatus !== 'APROVADA' || turma.inicio < hoje || turma.status === 'CANCELADA') {
      return [];
    }
    return [{
      id: turma.id,
      formacaoId: formacao.id,
      organizacaoId: org.id,
      titulo: formacao.titulo,
      area: formacao.area,
      descricao: formacao.descricao,
      cargaHoraria: formacao.cargaHoraria,
      inicio: turma.inicio,
      horario: turma.horario,
      localAula: turma.localAula,
      modalidade: turma.modalidade,
      vagas: turma.vagas,
      vagasDisponiveis: turma.vagasDisponiveis ?? turma.vagas,
      status: turma.status ?? 'ABERTA',
      organizacaoNome: org.nome,
      organizacaoCidade: org.cidade,
      organizacaoEmail: org.email,
      organizacaoTelefone: org.telefone ?? null,
      inscrito: false,
      inscricaoId: null,
    }];
  }).sort((a, b) => a.inicio.localeCompare(b.inicio) || a.id - b.id);
}

function SeletorFixtureDev({ modo, aoTrocar }) {
  return (
    <div
      role="group"
      aria-label="Dataset de teste dev"
      style={{
        position: 'fixed',
        bottom: '12px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 9999,
        display: 'inline-flex',
        flexWrap: 'wrap',
        gap: '4px',
        padding: '4px',
        borderRadius: '999px',
        background: '#e4e4e7',
        border: '1px solid #d4d4d8',
        boxShadow: '0 4px 14px rgba(0, 0, 0, 0.16)',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '12px',
        maxWidth: 'calc(100vw - 16px)',
      }}
    >
      {ESTADOS_DEV.map(([chave, rotulo]) => {
        const ativo = modo === chave;
        return (
          <button
            key={chave}
            type="button"
            aria-pressed={ativo}
            onClick={() => aoTrocar(chave)}
            style={{
              minHeight: '28px',
              padding: '4px 10px',
              border: 0,
              borderRadius: '999px',
              background: ativo ? '#ffffff' : 'transparent',
              color: ativo ? '#18181b' : '#52525b',
              fontWeight: ativo ? 700 : 500,
              fontSize: '12px',
              lineHeight: 1.2,
              cursor: 'pointer',
              boxShadow: ativo ? '0 1px 2px rgba(0,0,0,0.12)' : 'none',
            }}
          >
            {rotulo}
          </button>
        );
      })}
    </div>
  );
}

function App() {
  const [rotaTexto, setRotaTexto] = useState(lerRotaAtual);
  const [modoDev, setModoDev] = useState(lerModoDev);
  const [usuario, setUsuario] = useState(null);
  const [sessaoPronta, setSessaoPronta] = useState(false);
  const [avisoAuth, setAvisoAuth] = useState('');
  const [historicoInterno, setHistoricoInterno] = useState(() => (
    typeof document !== 'undefined' && document.referrer.startsWith(location.origin)
  ));

  const [filtros, setFiltros] = useState({ q: '', area: '', modalidade: '' });
  const [catalogoEstado, setCatalogoEstado] = useState({ itens: [], areas: [], total: 0, page: 0 });
  const [totalGeral, setTotalGeral] = useState(0);
  const [carregandoCatalogo, setCarregandoCatalogo] = useState(true);
  const [erroCatalogo, setErroCatalogo] = useState('');
  const [avisoCatalogo, setAvisoCatalogo] = useState('');
  const [ocupadoInscricaoId, setOcupadoInscricaoId] = useState(null);

  const [dadosGestao, setDadosGestao] = useState(vazio);
  const [carregandoGestao, setCarregandoGestao] = useState(false);
  const [erroGestao, setErroGestao] = useState('');

  const [dadosSimulados, setDadosSimulados] = useState(() => (
    modoDev === 'demo' ? vazio : structuredClone(FIXTURES_DEV[modoDev])
  ));
  const [limiteFixture, setLimiteFixture] = useState(TAMANHO_PAGINA_CATALOGO);

  const conteudoRef = useRef(null);
  const trocouRotaRef = useRef(false);
  const usuarioRef = useRef(usuario);
  const rotaTextoRef = useRef(rotaTexto);
  usuarioRef.current = usuario;
  rotaTextoRef.current = rotaTexto;
  const emFixture = import.meta.env.DEV && modoDev !== 'demo';
  const rota = useMemo(() => interpretarRota(rotaTexto), [rotaTexto]);
  const chaveGestao = chaveAcessoGestao(usuario);

  const navegar = useCallback((destino) => {
    const url = new URL(destino, location.origin);
    if (emFixture) {
      url.searchParams.set('data', modoDev);
    }
    if (!url.pathname.startsWith('/entrar')) {
      setAvisoAuth('');
    }
    const proximo = `${url.pathname}${url.search}`;
    if (proximo !== rotaTexto) {
      trocouRotaRef.current = true;
      setHistoricoInterno(true);
      history.pushState(null, '', proximo);
      setRotaTexto(proximo);
    }
  }, [emFixture, modoDev, rotaTexto]);

  const voltarPagina = useCallback(() => {
    if (historicoInterno && window.history.length > 1) {
      window.history.back();
    } else {
      navegar('/');
    }
  }, [historicoInterno, navegar]);

  useEffect(() => {
    registrarTratadorSessaoExpirada(() => {
      if (emFixture || !usuarioRef.current) return;
      setUsuario(null);
      setDadosGestao(vazio);
      setAvisoCatalogo('');
      setAvisoAuth('Sua sessão expirou. Entre novamente para continuar.');
      const atual = rotaTextoRef.current;
      const { pagina } = interpretarRota(atual);
      if (pagina !== 'entrar' && pagina !== 'cadastro') {
        navegar(`/entrar?voltar=${encodeURIComponent(atual)}`);
      }
    });
    return () => registrarTratadorSessaoExpirada(null);
  }, [emFixture, navegar]);

  useEffect(() => {
    const aoPop = () => {
      trocouRotaRef.current = true;
      setRotaTexto(`${location.pathname}${location.search}`);
    };
    window.addEventListener('popstate', aoPop);
    return () => window.removeEventListener('popstate', aoPop);
  }, []);

  useEffect(() => {
    if (emFixture) {
      setSessaoPronta(true);
      return;
    }
    api('auth/me')
      .then(res => setUsuario(res.autenticado ? res.usuario : null))
      .catch(() => setUsuario(null))
      .finally(() => setSessaoPronta(true));
  }, [emFixture]);

  const carregarCatalogo = useCallback(async (page = 0, anexar = false) => {
    if (emFixture) return;
    setErroCatalogo('');
    setCarregandoCatalogo(true);
    try {
      const qLimpo = filtros.q.trim();
      const semFiltro = !qLimpo && !filtros.area && !filtros.modalidade;
      const params = new URLSearchParams();
      if (qLimpo) params.set('q', qLimpo);
      if (filtros.area) params.set('area', filtros.area);
      if (filtros.modalidade) params.set('modalidade', filtros.modalidade);
      params.set('page', String(page));
      params.set('size', String(TAMANHO_PAGINA_CATALOGO));
      const res = await api(`catalogo?${params.toString()}`);
      if (semFiltro) {
        setTotalGeral(res.total);
      }
      setCatalogoEstado(atual => ({
        itens: anexar ? [...atual.itens, ...res.itens] : res.itens,
        areas: res.areas,
        total: res.total,
        page: res.page,
      }));
    } catch (erro) {
      setErroCatalogo(erro.message);
    } finally {
      setCarregandoCatalogo(false);
    }
  }, [emFixture, filtros]);

  useEffect(() => {
    if (!emFixture && sessaoPronta && rota.pagina === 'catalogo') {
      void carregarCatalogo(0, false);
    }
  }, [carregarCatalogo, emFixture, rota.pagina, sessaoPronta, usuario]);

  const carregarGestao = useCallback(async () => {
    if (emFixture || !chaveGestao) return;
    const temMesmoAcesso = () => chaveAcessoGestao(usuarioRef.current) === chaveGestao;
    setErroGestao('');
    setCarregandoGestao(true);
    try {
      const [organizacoes, formacoes, turmas] = await Promise.all([
        api('organizacoes'),
        api('formacoes'),
        api('turmas'),
      ]);
      if (temMesmoAcesso()) {
        setDadosGestao({ organizacoes, formacoes, turmas });
      }
    } catch (erro) {
      if (temMesmoAcesso()) {
        setErroGestao(erro.message);
      }
    } finally {
      if (temMesmoAcesso()) {
        setCarregandoGestao(false);
      }
    }
  }, [emFixture, chaveGestao]);

  useEffect(() => {
    if (rota.pagina === 'gestao' && sessaoPronta && !emFixture) {
      void carregarGestao();
    }
  }, [carregarGestao, emFixture, rota.pagina, sessaoPronta]);

  useEffect(() => {
    const titulos = {
      catalogo: 'Ponte de Aprendizagem — Catálogo de formações gratuitas',
      turma: 'Detalhes da turma — Ponte de Aprendizagem',
      entrar: 'Entrar — Ponte de Aprendizagem',
      cadastro: 'Criar conta — Ponte de Aprendizagem',
      inscricoes: 'Minhas inscrições — Ponte de Aprendizagem',
      gestao: usuario?.papel === 'ADMIN'
        ? 'Gerenciar ofertas — Ponte de Aprendizagem'
        : 'Minha organização — Ponte de Aprendizagem',
      naoEncontrada: 'Página não encontrada — Ponte de Aprendizagem',
    };
    document.title = titulos[rota.pagina] ?? titulos.catalogo;

    if (trocouRotaRef.current) {
      trocouRotaRef.current = false;
      window.scrollTo({ top: 0, behavior: 'auto' });
      conteudoRef.current?.focus();
    }
  }, [rota.pagina, usuario]);

  function trocarModoDev(proximo) {
    setModoDev(proximo);
    setLimiteFixture(TAMANHO_PAGINA_CATALOGO);
    const url = new URL(location.href);
    if (proximo === 'demo') url.searchParams.delete('data');
    else url.searchParams.set('data', proximo);
    const proximoUrl = `${url.pathname}${url.search}`;
    history.replaceState(null, '', proximoUrl);
    setRotaTexto(proximoUrl);
    if (proximo !== 'demo') {
      setDadosSimulados(structuredClone(FIXTURES_DEV[proximo]));
      setCarregandoCatalogo(false);
    }
  }

  function aoAutenticar(novoUsuario, voltarPara) {
    setAvisoAuth('');
    setUsuario(novoUsuario);
    setAvisoCatalogo('');
    if (voltarPara && voltarPara.startsWith('/')) {
      navegar(voltarPara);
      return;
    }
    if (novoUsuario.papel === 'ADMIN' || novoUsuario.papel === 'ORGANIZACAO') {
      navegar('/gestao');
    } else {
      navegar('/');
    }
  }

  async function sair() {
    await api('auth/logout', { metodo: 'POST' }).catch(() => null);
    setUsuario(null);
    setDadosGestao(vazio);
    setAvisoCatalogo('');
    if (rota.pagina === 'gestao' || rota.pagina === 'inscricoes') {
      navegar('/');
    }
  }

  async function inscreverNaTurma(turmaId) {
    setErroCatalogo('');
    setAvisoCatalogo('');
    setOcupadoInscricaoId(turmaId);
    try {
      const criada = await api(`turmas/${turmaId}/inscricoes`, { metodo: 'POST' });
      setCatalogoEstado(atual => ({
        ...atual,
        itens: atual.itens.map(item => (item.id === turmaId ? {
          ...item,
          inscrito: true,
          inscricaoId: criada.id,
          vagasDisponiveis: criada.vagasDisponiveis,
          status: criada.vagasDisponiveis === 0 ? 'LOTADA' : item.status,
        } : item)),
      }));
      setAvisoCatalogo('Inscrição confirmada! Veja os detalhes em "Minhas inscrições".');
      return criada;
    } catch (erro) {
      setErroCatalogo(erro.message);
      return null;
    } finally {
      setOcupadoInscricaoId(null);
    }
  }

  const sincronizarAposProibido = useCallback(async () => {
    const anterior = usuarioRef.current;
    if (emFixture || !anterior) return;
    try {
      const res = await api('auth/me');
      if (usuarioRef.current !== anterior) return;
      const atualizado = res.autenticado ? res.usuario : null;
      setUsuario(atualizado);
      if (chaveAcessoGestao(atualizado) !== chaveAcessoGestao(anterior)) {
        setDadosGestao(vazio);
      } else if (atualizado?.organizacaoStatus) {
        const { organizacaoId, organizacaoStatus } = atualizado;
        setDadosGestao(atual => {
          const mudou = atual.organizacoes.some(org => org.id === organizacaoId && org.status !== organizacaoStatus);
          if (!mudou) return atual;
          return {
            ...atual,
            organizacoes: atual.organizacoes.map(org => org.id === organizacaoId ? { ...org, status: organizacaoStatus } : org),
          };
        });
      }
    } catch {
      // Preserva a mensagem original de 403 se a sincronização falhar.
    }
  }, [emFixture]);

  async function salvar(recurso, item, id) {
    if (emFixture) {
      setDadosSimulados(atual => {
        const lista = atual[recurso];
        const proximoId = id ?? (lista.reduce((m, l) => Math.max(m, l.id), 0) + 1);
        const salvo = { ...item, id: proximoId };
        return {
          ...atual,
          [recurso]: id ? lista.map(linha => (linha.id === id ? salvo : linha)) : [...lista, salvo],
        };
      });
      return;
    }
    try {
      let salvo;
      if (id) {
        await api(`${recurso}/${id}`, { metodo: 'PUT', dados: item });
        salvo = await api(`${recurso}/${id}`);
      } else {
        salvo = await api(recurso, { metodo: 'POST', dados: item });
      }
      setDadosGestao(atual => ({
        ...atual,
        [recurso]: id ? atual[recurso].map(linha => (linha.id === id ? salvo : linha)) : [...atual[recurso], salvo],
      }));
    } catch (erro) {
      if (erro.status === 403) void sincronizarAposProibido();
      throw erro;
    }
  }

  async function excluir(recurso, id) {
    if (emFixture) {
      setDadosSimulados(atual => ({
        ...atual,
        [recurso]: atual[recurso].filter(linha => linha.id !== id),
      }));
      return;
    }
    try {
      await api(`${recurso}/${id}`, { metodo: 'DELETE' });
      setDadosGestao(atual => ({
        ...atual,
        [recurso]: atual[recurso].filter(linha => linha.id !== id),
      }));
    } catch (erro) {
      if (erro.status === 403) void sincronizarAposProibido();
      throw erro;
    }
  }

  async function alterarStatusOrganizacao(id, status) {
    if (emFixture) {
      setDadosSimulados(atual => ({
        ...atual,
        organizacoes: atual.organizacoes.map(o => (o.id === id ? { ...o, status } : o)),
      }));
      return;
    }
    try {
      await api(`organizacoes/${id}/status`, { metodo: 'PATCH', dados: { status } });
      setDadosGestao(atual => ({
        ...atual,
        organizacoes: atual.organizacoes.map(o => (o.id === id ? { ...o, status } : o)),
      }));
    } catch (erro) {
      if (erro.status === 403) void sincronizarAposProibido();
      throw erro;
    }
  }

  async function carregarInscritos(turmaId) {
    if (emFixture) return [];
    try {
      return await api(`turmas/${turmaId}/inscricoes`);
    } catch (erro) {
      if (erro.status === 403) void sincronizarAposProibido();
      throw erro;
    }
  }

  const dadosFixtureCatalogo = useMemo(() => {
    if (!emFixture) return null;
    const todos = achatarFixturesParaCatalogo(dadosSimulados);
    const areas = [...new Set(todos.map(i => i.area).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const termo = simplificar(filtros.q.trim());
    const filtrados = todos.filter(item => {
      if (filtros.area && item.area !== filtros.area) return false;
      if (filtros.modalidade && item.modalidade !== filtros.modalidade) return false;
      if (termo) {
        const alvo = simplificar(`${item.titulo} ${item.area} ${item.organizacaoCidade} ${item.organizacaoNome}`);
        if (!alvo.includes(termo)) return false;
      }
      return true;
    });
    return {
      itens: filtrados.slice(0, limiteFixture),
      areas,
      total: filtrados.length,
      todos,
    };
  }, [dadosSimulados, emFixture, filtros, limiteFixture]);

  function alterarFiltros(proximos) {
    setFiltros(proximos);
    setLimiteFixture(TAMANHO_PAGINA_CATALOGO);
  }

  function renderizarConteudo() {
    if (!sessaoPronta) {
      return <p className="limite aviso" role="status">Carregando…</p>;
    }

    if (rota.pagina === 'entrar') {
      return <Entrar voltarPara={rota.voltar} avisoSessao={avisoAuth} aoAutenticar={aoAutenticar} aoNavegar={navegar} />;
    }

    if (rota.pagina === 'cadastro') {
      return (
        <Cadastro
          key={rota.tipoCadastro}
          tipoInicial={rota.tipoCadastro}
          voltarPara={rota.voltar}
          aoAutenticar={aoAutenticar}
          aoNavegar={navegar}
        />
      );
    }

    const podeVoltar = historicoInterno && window.history.length > 1;

    if (rota.pagina === 'naoEncontrada') {
      return (
        <PaginaNaoEncontrada
          podeVoltar={podeVoltar}
          aoNavegar={navegar}
          aoVoltar={voltarPagina}
        />
      );
    }

    if (rota.pagina === 'turma') {
      const fixtureItem = emFixture
        ? dadosFixtureCatalogo.todos.find(i => i.id === rota.turmaId)
        : null;
      if (emFixture && !fixtureItem) {
        return (
          <PaginaNaoEncontrada
            podeVoltar={podeVoltar}
            aoNavegar={navegar}
            aoVoltar={voltarPagina}
          />
        );
      }
      return (
        <DetalheTurma
          turmaId={rota.turmaId}
          itemFixture={fixtureItem}
          usuario={usuario}
          ocupadoId={ocupadoInscricaoId}
          podeVoltar={podeVoltar}
          aoInscrever={inscreverNaTurma}
          aoNavegar={navegar}
          aoVoltar={voltarPagina}
        />
      );
    }

    if (rota.pagina === 'inscricoes') {
      if (!usuario) {
        return (
          <Entrar
            voltarPara="/minhas-inscricoes"
            avisoSessao={avisoAuth}
            aoAutenticar={aoAutenticar}
            aoNavegar={navegar}
          />
        );
      }
      if (usuario.papel !== 'ALUNO') {
        return (
          <section className="limite gestao">
            <div className="estado-vazio">
              <p>A área de inscrições é exclusiva para contas de aluno.</p>
              <a className="botao" href="/" onClick={e => { e.preventDefault(); navegar('/'); }}>
                Ir para o catálogo
              </a>
            </div>
          </section>
        );
      }
      return (
        <MinhasInscricoes
          aoNavegar={navegar}
          aoMudarInscricoes={() => void carregarCatalogo(0, false)}
        />
      );
    }

    if (rota.pagina === 'gestao') {
      if (emFixture) {
        return (
          <Gestao
            dados={dadosSimulados}
            usuario={{ papel: 'ADMIN', nome: 'Demo Dev' }}
            salvar={salvar}
            excluir={excluir}
            alterarStatusOrganizacao={alterarStatusOrganizacao}
            carregarInscritos={carregarInscritos}
          />
        );
      }
      if (!usuario) {
        return <Entrar voltarPara="/gestao" avisoSessao={avisoAuth} aoAutenticar={aoAutenticar} aoNavegar={navegar} />;
      }
      if (usuario.papel !== 'ADMIN' && usuario.papel !== 'ORGANIZACAO') {
        return (
          <section className="limite gestao">
            <div className="estado-vazio">
              <p>Apenas organizações e administradores acessam o painel de gestão.</p>
              <a className="botao" href="/" onClick={e => { e.preventDefault(); navegar('/'); }}>
                Ir para o catálogo
              </a>
            </div>
          </section>
        );
      }
      if (carregandoGestao) {
        return <p className="limite aviso" role="status">Carregando painel de gestão…</p>;
      }
      if (erroGestao) {
        return (
          <div className="limite aviso erro" role="alert">
            {erroGestao} <button type="button" onClick={carregarGestao}>Tentar novamente</button>
          </div>
        );
      }
      return (
        <Gestao
          key={chaveGestao}
          dados={dadosGestao}
          usuario={usuario}
          salvar={salvar}
          excluir={excluir}
          alterarStatusOrganizacao={alterarStatusOrganizacao}
          carregarInscritos={carregarInscritos}
        />
      );
    }

    const itensVisiveis = emFixture ? dadosFixtureCatalogo.itens : catalogoEstado.itens;
    const areasVisiveis = emFixture ? dadosFixtureCatalogo.areas : catalogoEstado.areas;
    const totalVisivel = emFixture ? dadosFixtureCatalogo.total : catalogoEstado.total;
    const totalAbertas = emFixture ? dadosFixtureCatalogo.todos.length : totalGeral;

    return (
      <Catalogo
        itens={itensVisiveis}
        areas={areasVisiveis}
        total={totalVisivel}
        totalGeral={totalAbertas}
        carregando={!emFixture && carregandoCatalogo}
        usuario={usuario}
        filtros={filtros}
        ocupadoId={ocupadoInscricaoId}
        avisoCatalogo={avisoCatalogo}
        erroCatalogo={erroCatalogo}
        aoAlterarFiltros={alterarFiltros}
        aoCarregarMais={() => {
          if (emFixture) {
            setLimiteFixture(atual => atual + TAMANHO_PAGINA_CATALOGO);
          } else {
            void carregarCatalogo(catalogoEstado.page + 1, true);
          }
        }}
        aoInscrever={inscreverNaTurma}
        aoNavegar={navegar}
      />
    );
  }

  return (
    <>
      <a className="pular" href="#conteudo">Pular para o conteúdo</a>
      <header className="topo">
        <div className="limite topo-interno">
          <a
            className="marca"
            href="/"
            onClick={e => {
              e.preventDefault();
              navegar('/');
            }}
          >
            <span className="marca-sinal" aria-hidden="true" />Ponte<span> de Aprendizagem</span>
          </a>
          <nav aria-label="Navegação principal">
            <a
              href="/"
              aria-current={rota.pagina === 'catalogo' || rota.pagina === 'turma' ? 'page' : undefined}
              onClick={e => {
                e.preventDefault();
                navegar('/');
              }}
            >
              Catálogo
            </a>

            {!usuario && (
              <>
                <a
                  href="/entrar"
                  aria-current={rota.pagina === 'entrar' ? 'page' : undefined}
                  onClick={e => {
                    e.preventDefault();
                    navegar('/entrar');
                  }}
                >
                  Entrar
                </a>
                <a
                  href="/cadastro"
                  aria-current={rota.pagina === 'cadastro' ? 'page' : undefined}
                  onClick={e => {
                    e.preventDefault();
                    navegar('/cadastro');
                  }}
                >
                  Cadastrar
                </a>
              </>
            )}

            {usuario?.papel === 'ALUNO' && (
              <a
                href="/minhas-inscricoes"
                aria-current={rota.pagina === 'inscricoes' ? 'page' : undefined}
                onClick={e => {
                  e.preventDefault();
                  navegar('/minhas-inscricoes');
                }}
              >
                Minhas inscrições
              </a>
            )}

            {(usuario?.papel === 'ADMIN' || usuario?.papel === 'ORGANIZACAO') && (
              <a
                href="/gestao"
                aria-current={rota.pagina === 'gestao' ? 'page' : undefined}
                onClick={e => {
                  e.preventDefault();
                  navegar('/gestao');
                }}
              >
                {usuario.papel === 'ADMIN' ? 'Gerenciar ofertas' : 'Minha organização'}
              </a>
            )}

            {usuario && (
              <button
                type="button"
                className="botao-sair"
                aria-label={`Sair da conta de ${usuario.nome}`}
                onClick={sair}
              >
                Sair
              </button>
            )}
          </nav>
        </div>
      </header>
      <main id="conteudo" ref={conteudoRef} tabIndex={-1}>
        {renderizarConteudo()}
      </main>
      <footer className="limite rodape">
        <span>Ponte de Aprendizagem</span>
        <span>Projeto Transforma Futuros · ODS 4</span>
      </footer>
      {import.meta.env.DEV && <SeletorFixtureDev modo={modoDev} aoTrocar={trocarModoDev} />}
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
