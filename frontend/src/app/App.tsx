import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Cadastro, Entrar } from '../features/auth/Auth';
import { Catalogo } from '../features/catalogo/Catalogo';
import { DetalheTurma } from '../features/catalogo/DetalheTurma';
import { TAMANHO_PAGINA_CATALOGO, useCatalogo } from '../features/catalogo/useCatalogo';
import { useInscricao } from '../features/catalogo/useInscricao';
import { PaginaNaoEncontrada } from '../features/erros/PaginaNaoEncontrada';
import { Gestao } from '../features/gestao/Gestao';
import { DADOS_GESTAO_VAZIOS, useGestao } from '../features/gestao/useGestao';
import { MinhasInscricoes } from '../features/inscricoes/MinhasInscricoes';
import {
  api,
  registrarTratadorSessaoExpirada,
} from '../shared/api/httpClient';
import { hojeSaoPaulo, simplificar } from '../shared/formatadores/texto';
import type { DadosGestao } from '../features/gestao/gestao.types';
import type { FiltrosCatalogo, ItemCatalogo } from '../features/catalogo/catalogo.types';
import type { Formacao, Organizacao } from '../shared/types/ofertas';
import type { ModoDevFixture } from './dev/devFixtures';
import type { RespostaAuthMe, UsuarioAutenticado } from '../shared/types/sessao';
import { construirUrlCatalogo, filtrosIguais, lerFiltrosDaUrl } from './filtrosUrl';
import { interpretarRota, lerRotaAtual, type PaginaRota } from './rotas';

const DEBOUNCE_BUSCA_MS = 200;

const SeletorFixtureDevLazy = import.meta.env.DEV
  ? lazy(() => import('./dev/SeletorFixtureDev').then(m => ({ default: m.SeletorFixtureDev })))
  : null;

function lerModoDev(): ModoDevFixture {
  if (!import.meta.env.DEV) return 'demo';
  const param = new URLSearchParams(location.search).get('data');
  if (param === 'worst' || param === 'empty' || param === 'one' || param === 'huge') {
    return param;
  }
  return 'demo';
}

function achatarFixturesParaCatalogo(dados: DadosGestao): ItemCatalogo[] {
  const formacoes = new Map<number, Formacao>(dados.formacoes.map(f => [f.id, f]));
  const organizacoes = new Map<number, Organizacao>(dados.organizacoes.map(o => [o.id, o]));
  const hoje = hojeSaoPaulo();

  return dados.turmas.flatMap((turma): ItemCatalogo[] => {
    const formacao = formacoes.get(turma.formacaoId);
    const org = formacao ? organizacoes.get(formacao.organizacaoId) : undefined;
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

export function App() {
  const [rotaTexto, setRotaTexto] = useState(lerRotaAtual);
  const [modoDev, setModoDev] = useState<ModoDevFixture>(lerModoDev);
  const [usuario, setUsuario] = useState<UsuarioAutenticado | null>(null);
  const [sessaoPronta, setSessaoPronta] = useState(false);
  const [avisoAuth, setAvisoAuth] = useState('');
  const [historicoInterno, setHistoricoInterno] = useState(() => (
    typeof document !== 'undefined' && document.referrer.startsWith(location.origin)
  ));

  const [filtrosPendentes, setFiltrosPendentes] = useState<FiltrosCatalogo>(() => lerFiltrosDaUrl(location.search));
  const [filtrosAplicados, setFiltrosAplicados] = useState<FiltrosCatalogo>(() => lerFiltrosDaUrl(location.search));
  const [erroCatalogo, setErroCatalogo] = useState('');

  const [dadosSimulados, setDadosSimulados] = useState(DADOS_GESTAO_VAZIOS);
  const [modoFixtureCarregado, setModoFixtureCarregado] = useState<ModoDevFixture | null>(null);
  const [limiteFixture, setLimiteFixture] = useState(TAMANHO_PAGINA_CATALOGO);

  const conteudoRef = useRef<HTMLElement | null>(null);
  const trocouRotaRef = useRef(false);
  const usuarioRef = useRef(usuario);
  const rotaTextoRef = useRef(rotaTexto);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  usuarioRef.current = usuario;
  rotaTextoRef.current = rotaTexto;

  const emFixture = import.meta.env.DEV && modoDev !== 'demo';
  const rota = useMemo(() => interpretarRota(rotaTexto), [rotaTexto]);
  const filtroPendenteDiferente = !filtrosIguais(filtrosPendentes, filtrosAplicados);
  const { catalogoEstado, totalGeral, carregamento, filtrosConcluidos, carregarCatalogo, carregarMais, registrarInscricao } =
    useCatalogo(filtrosAplicados, emFixture, setErroCatalogo);
  const { resultadoInscricao, turmasOcupadas, inscreverNaTurma, limparAvisoInscricao, limparSessaoInscricoes } =
    useInscricao(registrarInscricao);
  const atualizarUsuario = useCallback((novo: UsuarioAutenticado | null) => {
    limparSessaoInscricoes();
    setUsuario(novo);
  }, [limparSessaoInscricoes]);
  const gestao = useGestao({
    usuario,
    deveCarregar: rota.pagina === 'gestao' && sessaoPronta,
    emFixture,
    aoRevalidarUsuario: atualizarUsuario,
    atualizarDadosSimulados: setDadosSimulados,
  });
  const limparGestao = gestao.limpar;

  useEffect(() => {
    if (!import.meta.env.DEV || modoDev === 'demo') return undefined;
    let ativo = true;
    void import('./dev/devFixtures').then(({ FIXTURES_DEV }) => {
      if (!ativo) return;
      setDadosSimulados(structuredClone(FIXTURES_DEV[modoDev]));
      setModoFixtureCarregado(modoDev);
    });
    return () => {
      ativo = false;
    };
  }, [modoDev]);

  const navegar = useCallback((destino: string) => {
    const url = new URL(destino, location.origin);
    if (emFixture) {
      url.searchParams.set('data', modoDev);
    }
    if (!url.pathname.startsWith('/entrar')) {
      setAvisoAuth('');
    }
    const proximo = `${url.pathname}${url.search}`;
    if (proximo !== rotaTextoRef.current) {
      limparAvisoInscricao();
      trocouRotaRef.current = true;
      setHistoricoInterno(true);
      history.pushState(null, '', proximo);
      setRotaTexto(proximo);
    }
  }, [emFixture, limparAvisoInscricao, modoDev]);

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
      atualizarUsuario(null);
      limparGestao();
      setAvisoAuth('Sua sessão expirou. Entre novamente para continuar.');
      const atual = rotaTextoRef.current;
      const { pagina } = interpretarRota(atual);
      if (pagina !== 'entrar' && pagina !== 'cadastro') {
        navegar(`/entrar?voltar=${encodeURIComponent(atual)}`);
      }
    });
    return () => registrarTratadorSessaoExpirada(null);
  }, [atualizarUsuario, emFixture, limparGestao, navegar]);

  useEffect(() => {
    const aoPop = () => {
      limparAvisoInscricao();
      trocouRotaRef.current = true;
      const proximoTexto = `${location.pathname}${location.search}`;
      setRotaTexto(proximoTexto);
      const proxima = interpretarRota(proximoTexto);
      if (proxima.pagina === 'catalogo') {
        if (debounceTimerRef.current !== null) {
          clearTimeout(debounceTimerRef.current);
          debounceTimerRef.current = null;
        }
        const daUrl = lerFiltrosDaUrl(location.search);
        setFiltrosPendentes(daUrl);
        setFiltrosAplicados(daUrl);
        setLimiteFixture(TAMANHO_PAGINA_CATALOGO);
      }
    };
    window.addEventListener('popstate', aoPop);
    return () => window.removeEventListener('popstate', aoPop);
  }, [limparAvisoInscricao]);

  useEffect(() => () => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
    }
  }, []);

  useEffect(() => {
    if (emFixture) {
      setSessaoPronta(true);
      return undefined;
    }
    const controlador = new AbortController();
    api<RespostaAuthMe>('auth/me', { signal: controlador.signal })
      .then(res => {
        if (!controlador.signal.aborted) {
          atualizarUsuario(res.autenticado ? res.usuario : null);
        }
      })
      .catch(() => {
        if (!controlador.signal.aborted) atualizarUsuario(null);
      })
      .finally(() => {
        if (!controlador.signal.aborted) setSessaoPronta(true);
      });
    return () => {
      controlador.abort();
    };
  }, [atualizarUsuario, emFixture]);

  useEffect(() => {
    if (!emFixture && sessaoPronta && rota.pagina === 'catalogo') {
      void carregarCatalogo();
    }
  }, [carregarCatalogo, emFixture, rota.pagina, sessaoPronta, usuario]);

  useEffect(() => {
    const titulos: Record<PaginaRota, string> = {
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

  function trocarModoDev(proximo: ModoDevFixture): void {
    if (proximo === modoDev) return;
    limparAvisoInscricao();
    setModoFixtureCarregado(null);
    setModoDev(proximo);
    setLimiteFixture(TAMANHO_PAGINA_CATALOGO);
    const url = new URL(location.href);
    if (proximo === 'demo') url.searchParams.delete('data');
    else url.searchParams.set('data', proximo);
    const proximoUrl = `${url.pathname}${url.search}`;
    history.replaceState(null, '', proximoUrl);
    setRotaTexto(proximoUrl);
    if (proximo === 'demo') {
      setDadosSimulados(DADOS_GESTAO_VAZIOS);
    }
  }

  function aoAutenticar(novoUsuario: UsuarioAutenticado, voltarPara: string | null): void {
    setAvisoAuth('');
    atualizarUsuario(novoUsuario);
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

  async function sair(): Promise<void> {
    limparSessaoInscricoes();
    await api<void>('auth/logout', { metodo: 'POST' }).catch(() => null);
    atualizarUsuario(null);
    limparGestao();
    if (rota.pagina === 'gestao' || rota.pagina === 'inscricoes') {
      navegar('/');
    }
  }

  const dadosFixtureCatalogo = useMemo(() => {
    if (!emFixture) return null;
    const todos = achatarFixturesParaCatalogo(dadosSimulados);
    const areas = [...new Set(todos.map(i => i.area).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const termo = simplificar(filtrosAplicados.q.trim());
    const filtrados = todos.filter(item => {
      if (filtrosAplicados.area && item.area !== filtrosAplicados.area) return false;
      if (filtrosAplicados.modalidade && item.modalidade !== filtrosAplicados.modalidade) return false;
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
  }, [dadosSimulados, emFixture, filtrosAplicados, limiteFixture]);

  function aplicarFiltrosComUrl(proximos: FiltrosCatalogo): void {
    setFiltrosAplicados(proximos);
    const proximaUrl = construirUrlCatalogo('/', proximos, emFixture ? modoDev : undefined);
    if (proximaUrl !== rotaTextoRef.current) {
      history.pushState(null, '', proximaUrl);
      setHistoricoInterno(true);
      setRotaTexto(proximaUrl);
    }
  }

  function alterarFiltros(proximos: FiltrosCatalogo, imediato = false): void {
    setFiltrosPendentes(proximos);
    setLimiteFixture(TAMANHO_PAGINA_CATALOGO);
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (imediato) {
      aplicarFiltrosComUrl(proximos);
      return;
    }
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      aplicarFiltrosComUrl(proximos);
    }, DEBOUNCE_BUSCA_MS);
  }

  function carregarMaisCatalogo(): void {
    if (emFixture) {
      setLimiteFixture(atual => atual + TAMANHO_PAGINA_CATALOGO);
      return;
    }
    if (!filtroPendenteDiferente) carregarMais();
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

    if (rota.pagina === 'turma' && rota.turmaId !== null) {
      const fixtureItem = emFixture
        ? (dadosFixtureCatalogo?.todos.find(i => i.id === rota.turmaId) ?? null)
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
          key={rota.turmaId}
          turmaId={rota.turmaId}
          itemFixture={fixtureItem}
          usuario={usuario}
          ocupado={turmasOcupadas.has(rota.turmaId)}
          resultadoInscricao={resultadoInscricao}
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
          aoMudarInscricoes={() => void carregarCatalogo()}
        />
      );
    }

    if (rota.pagina === 'gestao') {
      if (emFixture) {
        return (
          <Gestao
            dados={dadosSimulados}
            usuario={{ id: 0, papel: 'ADMIN', nome: 'Demo Dev', organizacaoId: null }}
            salvar={gestao.salvar}
            excluir={gestao.excluir}
            alterarStatusOrganizacao={gestao.alterarStatusOrganizacao}
            carregarInscritos={gestao.carregarInscritos}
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
      if (gestao.carregando || (!gestao.carregada && !gestao.erro)) {
        return <p className="limite aviso" role="status">Carregando painel de gestão…</p>;
      }
      if (gestao.erro) {
        return (
          <div className="limite aviso erro" role="alert">
            {gestao.erro} <button type="button" onClick={() => void gestao.carregar()}>Tentar novamente</button>
          </div>
        );
      }
      return (
        <Gestao
          key={gestao.chave}
          dados={gestao.dados}
          usuario={usuario}
          salvar={gestao.salvar}
          excluir={gestao.excluir}
          alterarStatusOrganizacao={gestao.alterarStatusOrganizacao}
          carregarInscritos={gestao.carregarInscritos}
          atualizarLista={gestao.atualizarLista}
        />
      );
    }

    const itensVisiveis = emFixture ? (dadosFixtureCatalogo?.itens ?? []) : catalogoEstado.itens;
    const areasVisiveis = emFixture ? (dadosFixtureCatalogo?.areas ?? []) : catalogoEstado.areas;
    const totalVisivel = emFixture ? (dadosFixtureCatalogo?.total ?? 0) : catalogoEstado.total;
    const totalAbertas = emFixture ? (dadosFixtureCatalogo?.todos.length ?? 0) : totalGeral;
    const carregandoCatalogo = emFixture
      ? modoFixtureCarregado !== modoDev
      : carregamento === 'inicial' || !filtrosConcluidos || !filtrosIguais(filtrosAplicados, filtrosConcluidos);

    return (
      <Catalogo
        itens={itensVisiveis}
        areas={areasVisiveis}
        total={totalVisivel}
        totalGeral={totalAbertas}
        carregando={carregandoCatalogo}
        carregandoMais={!emFixture && carregamento === 'mais'}
        filtroPendenteDiferente={filtroPendenteDiferente}
        usuario={usuario}
        filtros={filtrosPendentes}
        turmasOcupadas={turmasOcupadas}
        resultadoInscricao={resultadoInscricao}
        erroCatalogo={emFixture ? '' : erroCatalogo}
        aoAlterarFiltros={alterarFiltros}
        aoCarregarMais={carregarMaisCatalogo}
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
                onClick={() => void sair()}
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
      {import.meta.env.DEV && SeletorFixtureDevLazy && (
        <Suspense fallback={null}>
          <SeletorFixtureDevLazy modo={modoDev} aoTrocar={trocarModoDev} />
        </Suspense>
      )}
    </>
  );
}
