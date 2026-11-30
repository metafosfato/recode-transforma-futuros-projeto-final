import assert from 'node:assert/strict';
import { test } from 'node:test';

const base = process.env.PONTE_URL ?? 'http://127.0.0.1:4173';

async function chamar(caminho, status, method = 'GET', body) {
  const resposta = await fetch(`${base}/api/${caminho}`, {
    method,
    ...(body && { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }),
  });
  if (resposta.status !== status) throw new Error(`${method} ${caminho}: ${resposta.status} ${await resposta.text()}`);
  const dados = status === 204 ? null : await resposta.json();
  return { dados, local: resposta.headers.get('location') };
}

test('catálogo inicial e ciclo de vida dos três registros pelo mesmo proxy da interface', async () => {
  const temporarios = [];
  const criar = async (recurso, item) => {
    const { dados, local } = await chamar(recurso, 201, 'POST', item);
    temporarios.unshift(`${recurso}/${dados.id}`);
    assert.equal(local, `/api/${recurso}/${dados.id}`);
    return dados;
  };

  try {
    const { dados: iniciais } = await chamar('turmas', 200);
    assert.ok(iniciais.length > 0);
    const { dados: ofertas } = await chamar('formacoes', 200);
    assert.ok(ofertas.some(item => item.titulo === 'Informática para o dia a dia'));
    const org = { nome: `Organização de teste ${Date.now()}`, cidade: 'Alegrete', email: 'teste@example.org' };
    await chamar('organizacoes', 400, 'POST', { ...org, email: 'formato inválido' });
    const { id: organizacaoId } = await criar('organizacoes', org);
    const novaOrg = { ...org, cidade: 'Santa Maria' };
    await chamar(`organizacoes/${organizacaoId}`, 204, 'PUT', novaOrg);
    assert.deepEqual((await chamar(`organizacoes/${organizacaoId}`, 200)).dados, { ...novaOrg, id: organizacaoId });

    const formacao = { organizacaoId, titulo: 'Tecnologia na prática', area: 'Tecnologia', descricao: 'Conteúdo de teste', cargaHoraria: 12 };
    await chamar('formacoes', 409, 'POST', { ...formacao, organizacaoId: Number.MAX_SAFE_INTEGER });
    const { id: formacaoId } = await criar('formacoes', formacao);
    await chamar(`formacoes/${formacaoId}`, 204, 'PUT', { ...formacao, cargaHoraria: 16 });
    assert.equal((await chamar(`formacoes/${formacaoId}`, 200)).dados.cargaHoraria, 16);
    await chamar(`organizacoes/${organizacaoId}`, 409, 'DELETE');

    const turma = { formacaoId, inicio: '2030-09-17', modalidade: 'ONLINE', vagas: 24 };
    await chamar('turmas', 400, 'POST', { ...turma, vagas: 0 });
    const { id: turmaId } = await criar('turmas', turma);
    await chamar(`turmas/${turmaId}`, 204, 'PUT', { ...turma, modalidade: 'HIBRIDA' });
    assert.deepEqual((await chamar(`turmas/${turmaId}`, 200)).dados, { ...turma, modalidade: 'HIBRIDA', id: turmaId });
    await chamar(`formacoes/${formacaoId}`, 409, 'DELETE');

    for (const [recurso, id] of [['organizacoes', organizacaoId], ['formacoes', formacaoId], ['turmas', turmaId]]) {
      assert.ok((await chamar(recurso, 200)).dados.some(item => item.id === id));
    }
    while (temporarios.length) {
      const registro = temporarios[0];
      await chamar(registro, 204, 'DELETE');
      temporarios.shift();
      await chamar(registro, 404);
    }
  } finally {
    for (const registro of temporarios) await chamar(registro, 204, 'DELETE');
  }
});
