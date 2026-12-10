import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import type { ItemCatalogo } from '../features/catalogo/catalogo.types';
import type { Organizacao } from '../shared/types/ofertas';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function criarItemCatalogo(id: number, overrides: Partial<ItemCatalogo> = {}): ItemCatalogo {
  return {
    id,
    formacaoId: id,
    organizacaoId: 1,
    titulo: `Formação ${id}`,
    area: 'Tecnologia',
    descricao: 'Descrição de curso gratuito.',
    cargaHoraria: 20,
    inicio: '2030-07-01',
    horario: 'Terças, 19h',
    localAula: null,
    modalidade: 'ONLINE',
    vagas: 30,
    vagasDisponiveis: 25,
    status: 'ABERTA',
    organizacaoNome: 'Instituto Horizonte',
    organizacaoCidade: 'Porto Alegre, RS',
    organizacaoEmail: 'horizonte@example.org',
    organizacaoTelefone: null,
    inscrito: false,
    inscricaoId: null,
    ...overrides,
  };
}

function simularApiInscricao(criarInscricao: () => Response | Promise<Response>) {
  const turma = criarItemCatalogo(1, { vagas: 1, vagasDisponiveis: 1 });
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url === '/api/auth/me') {
      return jsonResponse({
        autenticado: true,
        usuario: { id: 2, nome: 'Ana', papel: 'ALUNO', organizacaoId: null },
      });
    }
    if (url === '/api/auth/login') {
      return jsonResponse({ usuario: { id: 3, nome: 'Bia', papel: 'ALUNO', organizacaoId: null } });
    }
    if (url === '/api/auth/logout') return new Response(null, { status: 204 });
    if (url === '/api/auth/csrf') {
      return jsonResponse({ headerName: 'X-CSRF-TOKEN', token: 'csrf-ok' });
    }
    if (url === '/api/turmas/1/inscricoes') return criarInscricao();
    if (url === '/api/catalogo/1') return jsonResponse(turma);
    if (url === '/api/minhas-inscricoes') {
      return jsonResponse([{ ...turma, id: 9, turmaId: 1, turmaStatus: 'LOTADA', status: 'CONFIRMADA' }]);
    }
    if (url.startsWith('/api/catalogo?')) {
      return jsonResponse({ itens: [turma], areas: ['Tecnologia'], total: 1, page: 0, size: 24 });
    }
    return jsonResponse({}, 404);
  }));
}

describe('App integração (mutações, paginação determinística e popstate)', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/');
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it.each(['/', '/turmas/1'])('confirma a última vaga e abre Minhas inscrições a partir de %s', async (rota) => {
    window.history.replaceState(null, '', rota);
    simularApiInscricao(() => jsonResponse({ id: 9, vagasDisponiveis: 0 }, 201));
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'Inscrever-se' }));

    const link = await screen.findByRole('link', { name: 'Ver minhas inscrições' });
    expect(screen.getByText('Inscrição confirmada!').closest('[role="status"]')).toBeInTheDocument();
    expect(screen.getByText('Inscrito')).toBeInTheDocument();
    expect(link).toHaveAttribute('href', '/minhas-inscricoes');
    expect(link).toHaveFocus();
    await user.keyboard('{Enter}');

    expect(await screen.findByRole('heading', { name: 'Minhas inscrições' })).toBeInTheDocument();
    expect(await screen.findByText('Confirmada')).toBeInTheDocument();
    expect(screen.queryByText('Inscrição confirmada!')).not.toBeInTheDocument();
  });

  it.each(['link', 'histórico'])('suprime o aviso tardio ao voltar do detalhe pelo %s', async (navegacao) => {
    window.history.replaceState(null, '', '/turmas/1');
    let responder!: (resposta: Response) => void;
    const pendente = new Promise<Response>(resolve => { responder = resolve; });
    const criarInscricao = vi.fn(() => pendente);
    simularApiInscricao(criarInscricao);
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'Inscrever-se' }));
    await waitFor(() => expect(criarInscricao).toHaveBeenCalledOnce());
    if (navegacao === 'link') {
      const menu = screen.getByRole('navigation', { name: 'Navegação principal' });
      await user.click(within(menu).getByRole('link', { name: 'Catálogo' }));
    } else {
      await act(async () => {
        window.history.replaceState(null, '', '/');
        window.dispatchEvent(new PopStateEvent('popstate'));
      });
    }
    await screen.findByText('Formação 1');
    await act(async () => responder(jsonResponse({ id: 9, vagasDisponiveis: 0 }, 201)));

    expect(await screen.findByText('Inscrito')).toBeInTheDocument();
    expect(screen.queryByText(/Inscrição confirmada!/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Ver minhas inscrições' })).not.toBeInTheDocument();
  });

  it('ignora a resposta de sessão expirada de uma inscrição após entrar com outra conta', async () => {
    let responder!: (resposta: Response) => void;
    const pendente = new Promise<Response>(resolve => { responder = resolve; });
    const criarInscricao = vi.fn(() => pendente);
    simularApiInscricao(criarInscricao);
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'Inscrever-se' }));
    await waitFor(() => expect(criarInscricao).toHaveBeenCalledOnce());
    const menu = screen.getByRole('navigation', { name: 'Navegação principal' });
    await user.click(within(menu).getByRole('button', { name: 'Sair da conta de Ana' }));
    await user.click(await within(menu).findByRole('link', { name: 'Entrar' }));
    await user.type(screen.getByLabelText('E-mail'), 'bia@example.org');
    await user.type(screen.getByLabelText('Senha'), 'senha123');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await within(menu).findByRole('button', { name: 'Sair da conta de Bia' })).toBeInTheDocument();
    await act(async () => responder(jsonResponse({ mensagem: 'Sessão expirada' }, 401)));
    expect(within(menu).getByRole('button', { name: 'Sair da conta de Bia' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('mostra a falha na própria turma e permite tentar novamente', async () => {
    window.history.replaceState(null, '', '/turmas/1');
    simularApiInscricao(() => jsonResponse({ mensagem: 'A última vaga acabou de ser preenchida.' }, 409));
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'Inscrever-se' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('A última vaga acabou de ser preenchida.');
    expect(screen.getByRole('button', { name: 'Inscrever-se' })).toBeEnabled();
    expect(screen.queryByRole('link', { name: 'Ver minhas inscrições' })).not.toBeInTheDocument();
  });

  it('distingue catálogo vazio de busca sem resultados e devolve o foco ao limpar', async () => {
    window.history.replaceState(null, '', '/?data=empty&q=%20%20');
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText('Nenhuma turma disponível no momento.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Limpar filtros' })).not.toBeInTheDocument();

    const busca = screen.getByLabelText('Buscar formação');
    await user.type(busca, 'impossível');
    expect(await screen.findByText('Nenhuma turma corresponde aos filtros selecionados.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));

    expect(busca).toHaveValue('');
    expect(busca).toHaveFocus();
    expect(screen.getByText('Nenhuma turma disponível no momento.')).toBeInTheDocument();
  });

  it('não anuncia zero turmas enquanto carrega ou se a consulta falhar', async () => {
    let responder!: (resposta: Response) => void;
    const catalogoPendente = new Promise<Response>(resolve => { responder = resolve; });
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => (
      String(input) === '/api/auth/me'
        ? jsonResponse({ autenticado: false, usuario: null })
        : catalogoPendente
    )));
    render(<App />);

    expect(await screen.findByText('Carregando turmas…')).toBeInTheDocument();
    expect(screen.queryByText('0 turmas encontradas')).not.toBeInTheDocument();
    await act(async () => responder(jsonResponse({ mensagem: 'Catálogo indisponível' }, 500)));

    expect(await screen.findByRole('alert')).toHaveTextContent('Catálogo indisponível');
    expect(screen.queryByText('0 turmas encontradas')).not.toBeInTheDocument();
    expect(screen.queryByText(/Nenhuma turma/)).not.toBeInTheDocument();
  });

  it('mantém modal fechado e estado atualizado sem duplicar POST/PUT/DELETE quando GET pós-mutação falha', async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, '', '/gestao');

    const orgInicial: Organizacao = {
      id: 1,
      nome: 'Instituto Horizonte',
      cidade: 'Porto Alegre, RS',
      email: 'horizonte@example.org',
      telefone: '(51) 99999-0001',
      status: 'APROVADA',
    };
    const orgCriada: Organizacao = {
      id: 2,
      nome: 'Coletivo Aurora',
      cidade: 'Canoas, RS',
      email: 'aurora@example.org',
      telefone: null,
      status: 'APROVADA',
    };

    const chamadas: Array<{ url: string; method: string }> = [];
    let falharGetPosMutacao = true;
    let estadoServidorOrgs: Organizacao[] = [orgInicial];

    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      chamadas.push({ url, method });

      if (url === '/api/auth/me') {
        return jsonResponse({
          autenticado: true,
          usuario: { id: 1, nome: 'Admin', papel: 'ADMIN', organizacaoId: null },
        });
      }
      if (url === '/api/auth/csrf') {
        return jsonResponse({ headerName: 'X-CSRF-TOKEN', token: 'csrf-ok' });
      }
      if (url === '/api/formacoes' || url === '/api/turmas') {
        return jsonResponse([]);
      }
      if (url === '/api/organizacoes' && method === 'GET') {
        if (falharGetPosMutacao && chamadas.some(c => c.method !== 'GET')) {
          return jsonResponse({ mensagem: 'Falha transitória no GET' }, 500);
        }
        return jsonResponse(estadoServidorOrgs);
      }
      if (url === '/api/organizacoes' && method === 'POST') {
        estadoServidorOrgs = [orgInicial, orgCriada];
        return jsonResponse(orgCriada, 201);
      }
      if (url === '/api/organizacoes/2' && method === 'PUT') {
        estadoServidorOrgs = [orgInicial, { ...orgCriada, cidade: 'Pelotas, RS' }];
        return new Response(null, { status: 204 });
      }
      if (url === '/api/organizacoes/2' && method === 'GET') {
        return jsonResponse({ mensagem: 'Falha GET item' }, 500);
      }
      if (url === '/api/organizacoes/2' && method === 'DELETE') {
        estadoServidorOrgs = [orgInicial];
        return new Response(null, { status: 204 });
      }
      return jsonResponse({}, 404);
    }));

    render(<App />);

    await screen.findByText('Instituto Horizonte');

    // 1. POST (201) seguido de GET falho: modal fecha, linha aparece, zero POST duplicado
    await user.click(screen.getByRole('button', { name: 'Nova organização' }));
    await user.type(screen.getByLabelText('Nome'), 'Coletivo Aurora');
    await user.type(screen.getByLabelText('Cidade'), 'Canoas, RS');
    await user.type(screen.getByLabelText('E-mail institucional'), 'aurora@example.org');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Nova organização' })).not.toBeInTheDocument();
    });
    expect(screen.getByText('Coletivo Aurora')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Atualizar lista' })).toBeInTheDocument();
    expect(chamadas.filter(c => c.url === '/api/organizacoes' && c.method === 'POST')).toHaveLength(1);

    // Botão "Atualizar lista" executa apenas GET
    falharGetPosMutacao = false;
    const qtdMutacoesAntes = chamadas.filter(c => c.method !== 'GET').length;
    await user.click(screen.getByRole('button', { name: 'Atualizar lista' }));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Atualizar lista' })).not.toBeInTheDocument();
    });
    expect(chamadas.filter(c => c.method !== 'GET')).toHaveLength(qtdMutacoesAntes);

    // 2. PUT (204) seguido de GET falho: modal fecha e alteração permanece
    falharGetPosMutacao = true;
    await user.click(screen.getByRole('button', { name: 'Editar Coletivo Aurora' }));
    const campoCidade = screen.getByLabelText('Cidade');
    await user.clear(campoCidade);
    await user.type(campoCidade, 'Pelotas, RS');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Editar organização' })).not.toBeInTheDocument();
    });
    expect(screen.getByText('Pelotas, RS')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Atualizar lista' })).toBeInTheDocument();

    // 3. DELETE (204) seguido de GET falho: confirmação fecha e linha não volta como fantasma
    await user.click(screen.getByRole('button', { name: 'Excluir Coletivo Aurora' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar exclusão' }));

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Confirmar exclusão' })).not.toBeInTheDocument();
    });
    expect(screen.queryByText('Coletivo Aurora')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Atualizar lista' })).toBeInTheDocument();
  });

  it('pagina deterministicamente sem incrementar página ao falhar, aplica debounce 200ms, aborta paginação em voo e sincroniza popstate', async () => {
    const urlsChamadas: string[] = [];
    const sinaisPorUrl = new Map<string, AbortSignal>();
    let falharPagina1 = true;

    const pagina0Itens = Array.from({ length: 24 }, (_, idx) => criarItemCatalogo(idx + 1));
    const pagina1Itens = [criarItemCatalogo(25)];

    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      urlsChamadas.push(url);
      if (init?.signal) {
        sinaisPorUrl.set(url, init.signal);
      }

      if (url === '/api/auth/me') {
        return Promise.resolve(jsonResponse({ autenticado: false, usuario: null }));
      }
      if (url.startsWith('/api/catalogo?')) {
        const query = new URL(url, 'http://localhost').searchParams;
        const page = Number(query.get('page') ?? '0');
        const area = query.get('area') ?? '';
        const q = query.get('q') ?? '';

        if (page === 1 && falharPagina1) {
          return Promise.resolve(jsonResponse({ mensagem: 'Erro ao carregar página 1' }, 500));
        }
        if (page === 1 && !falharPagina1 && !q && !area) {
          // Simula paginação em voo que será abortada quando filtro mudar
          return new Promise((resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              reject(new DOMException('Aborted', 'AbortError'));
            }, { once: true });
            setTimeout(() => {
              resolve(jsonResponse({
                itens: pagina1Itens,
                areas: ['Tecnologia', 'Carreira'],
                total: 48,
                page: 1,
              }));
            }, 5000);
          });
        }
        if (area === 'Carreira' || q === 'py' || q === 'python') {
          return Promise.resolve(jsonResponse({
            itens: [criarItemCatalogo(99, { titulo: 'Python Comunitário', area: 'Carreira' })],
            areas: ['Tecnologia', 'Carreira'],
            total: 1,
            page: 0,
          }));
        }
        return Promise.resolve(jsonResponse({
          itens: pagina0Itens,
          areas: ['Tecnologia', 'Carreira'],
          total: 48,
          page: 0,
        }));
      }
      return Promise.resolve(jsonResponse({}, 404));
    }));

    render(<App />);

    await screen.findByText('Formação 1');

    // 1. Falha na página 1 não incrementa paginaCarregada; segunda tentativa pede page=1 novamente
    const botaoMais = screen.getByRole('button', { name: 'Mostrar mais turmas' });
    fireEvent.click(botaoMais);

    await screen.findByText('Erro ao carregar página 1');

    // Enquanto digita em q (antes de 200ms), botão "Mostrar mais turmas" fica desabilitado
    vi.useFakeTimers();
    const campoBusca = screen.getByLabelText('Buscar formação');
    fireEvent.change(campoBusca, { target: { value: 'a' } });
    expect(screen.getByRole('button', { name: 'Mostrar mais turmas' })).toBeDisabled();
    fireEvent.change(campoBusca, { target: { value: '' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    vi.useRealTimers();
    await screen.findByRole('button', { name: 'Mostrar mais turmas' });

    falharPagina1 = false;
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar mais turmas' }));

    const chamadasPagina1 = urlsChamadas.filter(u => u.includes('page=1'));
    expect(chamadasPagina1).toHaveLength(2);
    expect(urlsChamadas.some(u => u.includes('page=2'))).toBe(false);

    // 2. Troca de filtro após debounce de 200ms aborta paginação page=1 em voo
    vi.useFakeTimers();
    fireEvent.change(campoBusca, { target: { value: 'py' } });
    expect(screen.getByRole('button', { name: 'Carregando…' })).toBeDisabled();

    // Debounce de 200ms dispara nova busca
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    vi.useRealTimers();

    const sinalPagina1 = sinaisPorUrl.get('/api/catalogo?page=1&size=24');
    expect(sinalPagina1?.aborted).toBe(true);

    await screen.findByText('Python Comunitário');
    expect(window.location.search).toContain('q=py');

    await act(async () => {
      window.history.pushState(null, '', '/');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await screen.findByText('Formação 1');
    expect(screen.getByRole('button', { name: 'Mostrar mais turmas' })).toBeEnabled();

    // 3. popstate atualiza filtros na UI e resultados
    await act(async () => {
      window.history.pushState(null, '', '/?q=python&area=Carreira&modalidade=ONLINE');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });

    expect(screen.getByLabelText('Buscar formação')).toHaveValue('python');
    expect(screen.getByLabelText('Área')).toHaveValue('Carreira');
    expect(screen.getByLabelText('Modalidade')).toHaveValue('ONLINE');
    await waitFor(() => {
      expect(urlsChamadas.some(u => u.includes('q=python') && u.includes('area=Carreira') && u.includes('modalidade=ONLINE'))).toBe(true);
    });
  });
});
