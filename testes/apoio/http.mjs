import assert from 'node:assert/strict';

const base = process.env.PONTE_URL ?? 'http://127.0.0.1:4173';
const contasDemo = {
  ADMIN: 'admin@ponte.local',
  ORGANIZACAO: 'horizonte@example.org',
  ALUNO: 'aluno@ponte.local',
};

export function criarSessao() {
  let cookie = '';

  async function requisitar(caminho, method = 'GET', body, comCsrf = true) {
    const headers = {};
    if (method !== 'GET' && comCsrf) {
      const { dados: csrf } = await chamar('auth/csrf', 200);
      headers[csrf.headerName] = csrf.token;
    }
    if (cookie) headers.Cookie = cookie;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const resposta = await fetch(`${base}/api/${caminho}`, {
      method,
      headers,
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    const setCookie = resposta.headers.get('set-cookie');
    if (setCookie) {
      const par = setCookie.split(';')[0];
      cookie = par.slice(par.indexOf('=') + 1) ? par : '';
    }

    const texto = resposta.status === 204 ? '' : await resposta.text();
    let dados = null;
    if (texto) {
      try {
        dados = JSON.parse(texto);
      } catch {
        dados = texto;
      }
    }
    return {
      status: resposta.status,
      dados,
      headers: resposta.headers,
      local: resposta.headers.get('location'),
    };
  }

  async function chamar(caminho, statusEsperado, method = 'GET', body, comCsrf = true) {
    const res = await requisitar(caminho, method, body, comCsrf);
    assert.equal(res.status, statusEsperado, `${method} ${caminho} — ${JSON.stringify(res.dados)}`);
    return res;
  }

  return { requisitar, chamar };
}

export async function entrarDemo(papel) {
  const sessao = criarSessao();
  const { dados: { usuario } } = await sessao.chamar('auth/login', 200, 'POST', {
    email: contasDemo[papel],
    senha: 'ponte123',
  });
  assert.equal(usuario.papel, papel);
  return { sessao, usuario };
}
