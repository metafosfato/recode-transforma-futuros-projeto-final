import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Cadastro, Entrar } from './features/auth/Auth';
import { Catalogo } from './features/catalogo/Catalogo';
import { DetalheTurma } from './features/catalogo/DetalheTurma';
import { construirUrlCatalogo, filtrosIguais, lerFiltrosDaUrl } from './features/catalogo/filtrosUrl';
import { PaginaNaoEncontrada } from './features/erros/PaginaNaoEncontrada';
import { Gestao } from './features/gestao/Gestao';
import { MinhasInscricoes } from './features/inscricoes/MinhasInscricoes';
import {
  api,
  ErroApi,
  extrairMensagemErro,
  isAbortError,
  registrarTratadorSessaoExpirada,
} from './shared/api/httpClient';
import { hojeSaoPaulo, simplificar } from './shared/formatadores/texto';
import type {
  DadosGestao,
  FiltrosCatalogo,
  Formacao,
  InscritoTurma,
  ItemCatalogo,
  ModoDevFixture,
  Organizacao,
  RecursoGestao,
  RegistroGestao,
  RespostaAuthMe,
  RespostaCatalogo,
  RespostaCriacaoInscricao,
  ResultadoMutacao,
  StatusOrganizacao,
  TipoCadastro,
  Turma,
  UsuarioAutenticado,
  ValoresPayload,
} from './shared/types/dominio';

const vazio: DadosGestao = { organizacoes: [], formacoes: [], turmas: [] };
const TAMANHO_PAGINA_CATALOGO = 24;
const DEBOUNCE_BUSCA_MS = 200;

const SeletorFixtureDevLazy = import.meta.env.DEV
  ? lazy(() => import('./dev/SeletorFixtureDev').then(m => ({ default: m.SeletorFixtureDev })))
  : null;

type PaginaRota =
  | 'catalogo'
  | 'turma'
  | 'entrar'
  | 'cadastro'
  | 'inscricoes'
  | 'gestao'
  | 'naoEncontrada';

interface RotaInterpretada {
  pagina: PaginaRota;
  turmaId: number | null;
  voltar: string | null;
  tipoCadastro: TipoCadastro;
}

interface EstadoCatalogo {
  itens: ItemCatalogo[];
  areas: string[];
  total: number;
  paginaCarregada: number;
}

function chaveAcessoGestao(usuario: UsuarioAutenticado | null): string | null {
  if (usuario?.papel !== 'ADMIN' && usuario?.papel !== 'ORGANIZACAO') return null;
  return [usuario.id, usuario.papel, usuario.organizacaoId].join(':');
}

function lerModoDev(): ModoDevFixture {
  if (!import.meta.env.DEV) return 'demo';
  const param = new URLSearchParams(location.search).get('data');
  if (param === 'worst' || param === 'empty' || param === 'one' || param === 'huge') {
    return param;
  }
  return 'demo';
}

function lerRotaAtual(): string {
  if (location.hash === '#gestao') {
    history.replaceState(null, '', `/gestao${location.search}`);
  } else if (location.hash === '#catalogo') {
    history.replaceState(null, '', `/${location.search}`);
  }
  return `${location.pathname}${location.search}`;
}

export function interpretarRota(urlTexto: string): RotaInterpretada {
  const url = new URL(urlTexto, location.origin);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const voltar = url.searchParams.get('voltar');
  const tipoParam = url.searchParams.get('tipo');
  const tipoCadastro: TipoCadastro = tipoParam?.toUpperCase() === 'ORGANIZACAO' ? 'ORGANIZACAO' : 'ALUNO';
  const matchTurma = path.match(/^\/turmas\/(\d+)$/);

  if (path === '/') return { pagina: 'catalogo', turmaId: null, voltar: null, tipoCadastro };
  if (matchTurma) return { pagina: 'turma', turmaId: Number(matchTurma[1]), voltar: null, tipoCadastro };
  if (path === '/entrar') return { pagina: 'entrar', turmaId: null, voltar, tipoCadastro };
  if (path === '/cadastro') return { pagina: 'cadastro', turmaId: null, voltar, tipoCadastro };
  if (path === '/minhas-inscricoes') return { pagina: 'inscricoes', turmaId: null, voltar: null, tipoCadastro };
  if (path === '/gestao') return { pagina: 'gestao', turmaId: null, voltar: null, tipoCadastro };
  return { pagina: 'naoEncontrada', turmaId: null, voltar: null, tipoCadastro };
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
  const [catalogoEstado, setCatalogoEstado] = useState<EstadoCatalogo>({
    itens: [],
    areas: [],
    total: 0,
    paginaCarregada: -1,
  });
  const [totalGeral, setTotalGeral] = useState(0);
  const [carregandoPaginaZero, setCarregandoPaginaZero] = useState(true);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [erroCatalogo, setErroCatalogo] = useState('');
  const [avisoCatalogo, setAvisoCatalogo] = useState('');
  const [ocupadoInscricaoId, setOcupadoInscricaoId] = useState<number | null>(null);

  const [dadosGestao, setDadosGestao] = useState<DadosGestao>(vazio);
  const [gestaoCarregada, setGestaoCarregada] = useState(false);
  const [carregandoGestao, setCarregandoGestao] = useState(false);
  const [erroGestao, setErroGestao] = useState('');

  const [dadosSimulados, setDadosSimulados] = useState<DadosGestao>(vazio);
  const [limiteFixture, setLimiteFixture] = useState(TAMANHO_PAGINA_CATALOGO);

  const conteudoRef = useRef<HTMLElement | null>(null);
  const trocouRotaRef = useRef(false);
  const usuarioRef = useRef(usuario);
  const rotaTextoRef = useRef(rotaTexto);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const catalogoAbortRef = useRef<AbortController | null>(null);
  const catalogoSeqRef = useRef(0);

  usuarioRef.current = usuario;
  rotaTextoRef.current = rotaTexto;

  const emFixture = import.meta.env.DEV && modoDev !== 'demo';
  const rota = useMemo(() => interpretarRota(rotaTexto), [rotaTexto]);
  const chaveGestao = chaveAcessoGestao(usuario);
  const filtroPendenteDiferente = !filtrosIguais(filtrosPendentes, filtrosAplicados);

  useEffect(() => {
    if (!import.meta.env.DEV || modoDev === 'demo') return undefined;
    let ativo = true;
    void import('./dev/devFixtures').then(({ FIXTURES_DEV }) => {
      if (!ativo) return;
      setDadosSimulados(structuredClone(FIXTURES_DEV[modoDev]));
      setCarregandoPaginaZero(false);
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
      trocouRotaRef.current = true;
      setHistoricoInterno(true);
      history.pushState(null, '', proximo);
      setRotaTexto(proximo);
    }
  }, [emFixture, modoDev]);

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
      setGestaoCarregada(false);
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
  }, []);

  useEffect(() => () => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
    }
    catalogoAbortRef.current?.abort();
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
          setUsuario(res.autenticado ? res.usuario : null);
        }
      })
      .catch(() => {
        if (!controlador.signal.aborted) setUsuario(null);
      })
      .finally(() => {
        if (!controlador.signal.aborted) setSessaoPronta(true);
      });
    return () => {
      controlador.abort();
    };
  }, [emFixture]);

  const carregarCatalogo = useCallback(async (page = 0, anexar = false) => {
    if (emFixture) return;

    if (!anexar) {
      catalogoAbortRef.current?.abort();
    }

    const controlador = new AbortController();
    catalogoAbortRef.current = controlador;
    const seq = ++catalogoSeqRef.current;

    setErroCatalogo('');
    if (anexar) {
      setCarregandoMais(true);
    } else {
      setCarregandoPaginaZero(true);
    }

    try {
      const qLimpo = filtrosAplicados.q.trim();
      const semFiltro = !qLimpo && !filtrosAplicados.area && !filtrosAplicados.modalidade;
      const params = new URLSearchParams();
      if (qLimpo) params.set('q', qLimpo);
      if (filtrosAplicados.area) params.set('area', filtrosAplicados.area);
      if (filtrosAplicados.modalidade) params.set('modalidade', filtrosAplicados.modalidade);
      params.set('page', String(page));
      params.set('size', String(TAMANHO_PAGINA_CATALOGO));

      const res = await api<RespostaCatalogo>(`catalogo?${params.toString()}`, {
        signal: controlador.signal,
      });

      if (controlador.signal.aborted || seq !== catalogoSeqRef.current) return;

      if (semFiltro) {
        setTotalGeral(res.total);
      }
      setCatalogoEstado(atual => ({
        itens: anexar ? [...atual.itens, ...res.itens] : res.itens,
        areas: res.areas,
        total: res.total,
        paginaCarregada: res.page,
      }));
    } catch (erro) {
      if (controlador.signal.aborted || isAbortError(erro) || seq !== catalogoSeqRef.current) {
        return;
      }
      setErroCatalogo(extrairMensagemErro(erro));
    } finally {
      if (seq === catalogoSeqRef.current) {
        if (anexar) {
          setCarregandoMais(false);
        } else {
          setCarregandoPaginaZero(false);
        }
      }
    }
  }, [emFixture, filtrosAplicados]);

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
        api<Organizacao[]>('organizacoes'),
        api<Formacao[]>('formacoes'),
        api<Turma[]>('turmas'),
      ]);
      if (temMesmoAcesso()) {
        setDadosGestao({ organizacoes, formacoes, turmas });
        setGestaoCarregada(true);
      }
    } catch (erro) {
      if (temMesmoAcesso()) {
        setErroGestao(extrairMensagemErro(erro));
      }
    } finally {
      if (temMesmoAcesso()) {
        setCarregandoGestao(false);
      }
    }
  }, [emFixture, chaveGestao]);

  const atualizarListaGestaoApenasGet = useCallback(async () => {
    if (emFixture || !chaveGestao) return;
    const [organizacoes, formacoes, turmas] = await Promise.all([
      api<Organizacao[]>('organizacoes'),
      api<Formacao[]>('formacoes'),
      api<Turma[]>('turmas'),
    ]);
    if (chaveAcessoGestao(usuarioRef.current) === chaveGestao) {
      setDadosGestao({ organizacoes, formacoes, turmas });
    }
  }, [emFixture, chaveGestao]);

  useEffect(() => {
    if (rota.pagina === 'gestao' && sessaoPronta && !emFixture) {
      void carregarGestao();
    }
  }, [carregarGestao, emFixture, rota.pagina, sessaoPronta]);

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
    setModoDev(proximo);
    setLimiteFixture(TAMANHO_PAGINA_CATALOGO);
    const url = new URL(location.href);
    if (proximo === 'demo') url.searchParams.delete('data');
    else url.searchParams.set('data', proximo);
    const proximoUrl = `${url.pathname}${url.search}`;
    history.replaceState(null, '', proximoUrl);
    setRotaTexto(proximoUrl);
    if (proximo === 'demo') {
      setDadosSimulados(vazio);
    }
  }

  function aoAutenticar(novoUsuario: UsuarioAutenticado, voltarPara: string | null): void {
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

  async function sair(): Promise<void> {
    await api<void>('auth/logout', { metodo: 'POST' }).catch(() => null);
    setUsuario(null);
    setDadosGestao(vazio);
    setAvisoCatalogo('');
    if (rota.pagina === 'gestao' || rota.pagina === 'inscricoes') {
      navegar('/');
    }
  }

  async function inscreverNaTurma(turmaId: number): Promise<RespostaCriacaoInscricao | null> {
    setErroCatalogo('');
    setAvisoCatalogo('');
    setOcupadoInscricaoId(turmaId);
    try {
      const criada = await api<RespostaCriacaoInscricao>(`turmas/${turmaId}/inscricoes`, { metodo: 'POST' });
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
      setErroCatalogo(extrairMensagemErro(erro));
      return null;
    } finally {
      setOcupadoInscricaoId(null);
    }
  }

  const sincronizarAposProibido = useCallback(async () => {
    const anterior = usuarioRef.current;
    if (emFixture || !anterior) return;
    try {
      const res = await api<RespostaAuthMe>('auth/me');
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
            organizacoes: atual.organizacoes.map(org => (
              org.id === organizacaoId ? { ...org, status: organizacaoStatus } : org
            )),
          };
        });
      }
    } catch {
      // Preserva a mensagem original de 403 se a sincronização falhar.
    }
  }, [emFixture]);

  async function salvar(recurso: RecursoGestao, item: ValoresPayload, id?: number): Promise<ResultadoMutacao> {
    if (emFixture) {
      setDadosSimulados(atual => {
        const lista = atual[recurso] as RegistroGestao[];
        const proximoId = id ?? (lista.reduce((m, l) => Math.max(m, l.id), 0) + 1);
        const salvo = { ...item, id: proximoId } as unknown as RegistroGestao;
        return {
          ...atual,
          [recurso]: id ? lista.map(linha => (linha.id === id ? salvo : linha)) : [...lista, salvo],
        };
      });
      return { sincronizado: true };
    }

    try {
      if (id !== undefined) {
        await api<void>(`${recurso}/${id}`, { metodo: 'PUT', dados: item });
        setDadosGestao(atual => ({
          ...atual,
          [recurso]: (atual[recurso] as RegistroGestao[]).map(linha => (
            linha.id === id ? ({ ...linha, ...item, id } as RegistroGestao) : linha
          )),
        }));
        try {
          const atualizado = await api<RegistroGestao>(`${recurso}/${id}`);
          setDadosGestao(atual => ({
            ...atual,
            [recurso]: (atual[recurso] as RegistroGestao[]).map(linha => (
              linha.id === id ? atualizado : linha
            )),
          }));
          return { sincronizado: true };
        } catch {
          return { sincronizado: false };
        }
      }

      const criado = await api<RegistroGestao>(recurso, { metodo: 'POST', dados: item });
      setDadosGestao(atual => ({
        ...atual,
        [recurso]: [...(atual[recurso] as RegistroGestao[]), criado],
      }));
      try {
        const lista = await api<RegistroGestao[]>(recurso);
        setDadosGestao(atual => ({
          ...atual,
          [recurso]: lista,
        }));
        return { sincronizado: true };
      } catch {
        return { sincronizado: false };
      }
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 403) void sincronizarAposProibido();
      throw erro;
    }
  }

  async function excluir(recurso: RecursoGestao, id: number): Promise<ResultadoMutacao> {
    if (emFixture) {
      setDadosSimulados(atual => ({
        ...atual,
        [recurso]: (atual[recurso] as RegistroGestao[]).filter(linha => linha.id !== id),
      }));
      return { sincronizado: true };
    }
    try {
      await api<void>(`${recurso}/${id}`, { metodo: 'DELETE' });
      setDadosGestao(atual => ({
        ...atual,
        [recurso]: (atual[recurso] as RegistroGestao[]).filter(linha => linha.id !== id),
      }));
      try {
        const lista = await api<RegistroGestao[]>(recurso);
        setDadosGestao(atual => ({
          ...atual,
          [recurso]: lista,
        }));
        return { sincronizado: true };
      } catch {
        return { sincronizado: false };
      }
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 403) void sincronizarAposProibido();
      throw erro;
    }
  }

  async function alterarStatusOrganizacao(id: number, status: StatusOrganizacao): Promise<ResultadoMutacao> {
    if (emFixture) {
      setDadosSimulados(atual => ({
        ...atual,
        organizacoes: atual.organizacoes.map(o => (o.id === id ? { ...o, status } : o)),
      }));
      return { sincronizado: true };
    }
    try {
      await api<void>(`organizacoes/${id}/status`, { metodo: 'PATCH', dados: { status } });
      setDadosGestao(atual => ({
        ...atual,
        organizacoes: atual.organizacoes.map(o => (o.id === id ? { ...o, status } : o)),
      }));
      try {
        const lista = await api<Organizacao[]>('organizacoes');
        setDadosGestao(atual => ({
          ...atual,
          organizacoes: lista,
        }));
        return { sincronizado: true };
      } catch {
        return { sincronizado: false };
      }
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 403) void sincronizarAposProibido();
      throw erro;
    }
  }

  async function carregarInscritos(turmaId: number): Promise<InscritoTurma[]> {
    if (emFixture) return [];
    try {
      return await api<InscritoTurma[]>(`turmas/${turmaId}/inscricoes`);
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 403) void sincronizarAposProibido();
      throw erro;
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
    if (carregandoPaginaZero || carregandoMais || filtroPendenteDiferente) {
      return;
    }
    const proximaPagina = Math.max(0, catalogoEstado.paginaCarregada) + 1;
    void carregarCatalogo(proximaPagina, true);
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
            usuario={{ id: 0, papel: 'ADMIN', nome: 'Demo Dev', organizacaoId: null }}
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
      if (carregandoGestao || (!gestaoCarregada && !erroGestao)) {
        return <p className="limite aviso" role="status">Carregando painel de gestão…</p>;
      }
      if (erroGestao) {
        return (
          <div className="limite aviso erro" role="alert">
            {erroGestao} <button type="button" onClick={() => void carregarGestao()}>Tentar novamente</button>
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
          atualizarLista={atualizarListaGestaoApenasGet}
        />
      );
    }

    const itensVisiveis = emFixture ? (dadosFixtureCatalogo?.itens ?? []) : catalogoEstado.itens;
    const areasVisiveis = emFixture ? (dadosFixtureCatalogo?.areas ?? []) : catalogoEstado.areas;
    const totalVisivel = emFixture ? (dadosFixtureCatalogo?.total ?? 0) : catalogoEstado.total;
    const totalAbertas = emFixture ? (dadosFixtureCatalogo?.todos.length ?? 0) : totalGeral;

    return (
      <Catalogo
        itens={itensVisiveis}
        areas={areasVisiveis}
        total={totalVisivel}
        totalGeral={totalAbertas}
        carregando={!emFixture && carregandoPaginaZero}
        carregandoMais={!emFixture && carregandoMais}
        filtroPendenteDiferente={!emFixture && filtroPendenteDiferente}
        usuario={usuario}
        filtros={filtrosPendentes}
        ocupadoId={ocupadoInscricaoId}
        avisoCatalogo={avisoCatalogo}
        erroCatalogo={erroCatalogo}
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
