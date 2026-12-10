interface RespostaCsrf {
  headerName: string;
  token: string;
}

export type MetodoHttp = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface OpcoesApi {
  metodo?: MetodoHttp;
  dados?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
}

interface CorpoErroApi {
  mensagem?: string;
  campos?: Record<string, string> | null;
}

export class ErroApi extends Error {
  readonly status: number;
  readonly campos: Record<string, string> | null;
  readonly retryAfter: number | null;

  constructor(
    mensagem: string,
    status: number,
    campos: Record<string, string> | null = null,
    retryAfter: number | null = null,
  ) {
    super(mensagem);
    this.name = 'ErroApi';
    this.status = status;
    this.campos = campos;
    this.retryAfter = retryAfter;
  }
}

export function isAbortError(erro: unknown): boolean {
  return (
    (erro instanceof DOMException && erro.name === 'AbortError')
    || (typeof erro === 'object' && erro !== null && 'name' in erro && (erro as { name?: unknown }).name === 'AbortError')
  );
}

export function extrairMensagemErro(erro: unknown, padrao = 'Não foi possível concluir a operação. Tente novamente.'): string {
  return erro instanceof Error && erro.message ? erro.message : padrao;
}

let aoExpirarSessao: (() => void) | null = null;

export function registrarTratadorSessaoExpirada(tratador: (() => void) | null): void {
  aoExpirarSessao = typeof tratador === 'function' ? tratador : null;
}

const TIMEOUT_PADRAO_MS = 15_000;

export async function api<T = unknown>(recurso: string, opcoes: OpcoesApi = {}): Promise<T> {
  const { metodo = 'GET', dados, signal, timeoutMs = TIMEOUT_PADRAO_MS } = opcoes;

  if (signal?.aborted) {
    throw new DOMException('Operação cancelada.', 'AbortError');
  }

  // Controle manual de timeout e cancelamento externo para compatibilidade com Safari 16.4-17.3 e Firefox 114-123.
  const controlador = new AbortController();
  let expirouTimeout = false;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  if (timeoutMs > 0) {
    timeoutId = setTimeout(() => {
      expirouTimeout = true;
      controlador.abort();
    }, timeoutMs);
  }

  const aoAbortarExterno = (): void => {
    controlador.abort();
  };

  if (signal) {
    signal.addEventListener('abort', aoAbortarExterno, { once: true });
  }

  try {
    const headers: Record<string, string> = {};
    if (metodo !== 'GET') {
      const csrf = await api<RespostaCsrf>('auth/csrf', {
        signal: controlador.signal,
        timeoutMs: 0,
      });
      headers[csrf.headerName] = csrf.token;
    }
    if (dados !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    const resposta = await fetch(`/api/${recurso}`, {
      method: metodo,
      credentials: 'same-origin',
      headers,
      signal: controlador.signal,
      ...(dados !== undefined && { body: JSON.stringify(dados) }),
    });

    if (!resposta.ok) {
      const corpo = (await resposta.json().catch(() => null)) as CorpoErroApi | null;
      const retryHeader = resposta.headers.get('retry-after');
      const retrySegundos = retryHeader ? Number.parseInt(retryHeader, 10) : Number.NaN;
      const retryAfter = Number.isFinite(retrySegundos) && retrySegundos > 0 ? retrySegundos : null;

      const erro = new ErroApi(
        corpo?.mensagem ?? 'Não foi possível concluir a operação. Tente novamente.',
        resposta.status,
        corpo?.campos ?? null,
        retryAfter,
      );

      if (
        resposta.status === 401
        && !controlador.signal.aborted
        && recurso !== 'auth/login'
        && recurso !== 'auth/cadastro'
        && recurso !== 'auth/me'
      ) {
        aoExpirarSessao?.();
      }
      throw erro;
    }

    if (resposta.status === 204) {
      return undefined as T;
    }
    return (await resposta.json()) as T;
  } catch (erro) {
    if (expirouTimeout) {
      throw new ErroApi('A requisição demorou mais que o esperado. Tente novamente.', 408);
    }
    if (signal?.aborted || isAbortError(erro)) {
      throw new DOMException('Operação cancelada.', 'AbortError');
    }
    throw erro;
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
    if (signal) {
      signal.removeEventListener('abort', aoAbortarExterno);
    }
  }
}
