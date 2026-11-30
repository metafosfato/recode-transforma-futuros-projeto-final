export async function api(recurso, { metodo = 'GET', dados } = {}) {
  const headers = {};
  if (metodo !== 'GET') {
    const csrf = await api('auth/csrf');
    headers[csrf.headerName] = csrf.token;
  }
  if (dados !== undefined) headers['Content-Type'] = 'application/json';
  const resposta = await fetch(`/api/${recurso}`, {
    method: metodo,
    credentials: 'same-origin',
    headers,
    ...(dados !== undefined && { body: JSON.stringify(dados) }),
  });
  if (!resposta.ok) {
    const corpo = await resposta.json().catch(() => null);
    const erro = new Error(corpo?.mensagem ?? 'Não foi possível concluir a operação. Tente novamente.');
    erro.status = resposta.status;
    erro.campos = corpo?.campos ?? null;
    throw erro;
  }
  if (resposta.status !== 204) return resposta.json();
}
