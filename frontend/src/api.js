export async function api(recurso, { metodo = 'GET', dados } = {}) {
  const resposta = await fetch(`/api/${recurso}`, {
    method: metodo,
    ...(dados && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dados) }),
  });
  if (!resposta.ok) {
    const erro = await resposta.json().catch(() => null);
    throw new Error(erro?.mensagem ?? 'Não foi possível acessar o catálogo. Tente novamente.');
  }
  if (resposta.status !== 204) return resposta.json();
}
