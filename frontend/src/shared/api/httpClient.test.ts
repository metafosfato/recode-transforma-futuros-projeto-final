import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ErroApi, isAbortError, registrarTratadorSessaoExpirada } from './httpClient';

describe('httpClient', () => {
  afterEach(() => {
    registrarTratadorSessaoExpirada(null);
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('aborta manualmente por timeout sem usar AbortSignal.any ou AbortSignal.timeout', async () => {
    vi.useFakeTimers();
    const signalStatic = AbortSignal as unknown as {
      any?: (...args: unknown[]) => AbortSignal;
      timeout?: (ms: number) => AbortSignal;
    };
    const anySpy = typeof signalStatic.any === 'function' ? vi.spyOn(signalStatic, 'any') : null;
    const timeoutSpy = typeof signalStatic.timeout === 'function' ? vi.spyOn(signalStatic, 'timeout') : null;

    vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => (
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        }, { once: true });
      })
    )));

    const promessa = api('catalogo', { timeoutMs: 250 });
    const rejeicao = expect(promessa).rejects.toMatchObject({
      name: 'ErroApi',
      status: 408,
    });
    await vi.advanceTimersByTimeAsync(250);
    await rejeicao;

    if (anySpy) expect(anySpy).not.toHaveBeenCalled();
    if (timeoutSpy) expect(timeoutSpy).not.toHaveBeenCalled();
  });

  it('propaga cancelamento externo via AbortController e remove listener no finally', async () => {
    const externo = new AbortController();
    const removeSpy = vi.spyOn(externo.signal, 'removeEventListener');

    vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => (
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        }, { once: true });
      })
    )));

    const promessa = api('catalogo', { signal: externo.signal, timeoutMs: 10_000 });
    externo.abort();

    try {
      await promessa;
      expect.fail('Deveria ter abortado');
    } catch (erro) {
      expect(isAbortError(erro)).toBe(true);
    }
    expect(removeSpy).toHaveBeenCalledWith('abort', expect.any(Function));
  });

  it('envia CSRF em mutações, interpreta Retry-After, campos e aciona tratador de 401 fora de login', async () => {
    const onExpirar = vi.fn();
    registrarTratadorSessaoExpirada(onExpirar);

    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ headerName: 'X-CSRF-TOKEN', token: 'tok-123' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        mensagem: 'Muitas tentativas.',
        campos: { email: 'Bloqueado' },
      }), {
        status: 429,
        headers: { 'Content-Type': 'application/json', 'retry-after': '42' },
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ mensagem: 'Não autorizado' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ headerName: 'X-CSRF-TOKEN', token: 'tok-456' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ mensagem: 'Credenciais inválidas' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }));

    vi.stubGlobal('fetch', fetchMock);

    try {
      await api('organizacoes', { metodo: 'POST', dados: { nome: 'Teste' } });
      expect.fail('Deveria lançar ErroApi 429');
    } catch (erro) {
      expect(erro).toBeInstanceOf(ErroApi);
      const apiErr = erro as ErroApi;
      expect(apiErr.status).toBe(429);
      expect(apiErr.retryAfter).toBe(42);
      expect(apiErr.campos).toEqual({ email: 'Bloqueado' });
    }

    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/organizacoes',
      expect.objectContaining({
        method: 'POST',
        credentials: 'same-origin',
        headers: expect.objectContaining({
          'X-CSRF-TOKEN': 'tok-123',
          'Content-Type': 'application/json',
        }),
      }),
    );

    await expect(api('organizacoes')).rejects.toMatchObject({ status: 401 });
    expect(onExpirar).toHaveBeenCalledTimes(1);

    await expect(api('auth/login', { metodo: 'POST', dados: { email: 'a@b.com', senha: '123' } })).rejects.toMatchObject({
      status: 401,
    });
    expect(onExpirar).toHaveBeenCalledTimes(1);
  });
});
