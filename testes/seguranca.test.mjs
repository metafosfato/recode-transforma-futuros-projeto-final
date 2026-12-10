import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { criarSessao, entrarDemo } from './apoio/http.mjs';
import { acompanharRegistros, dadosFormacao, dadosOrganizacao, dadosTurma } from './apoio/registros.mjs';

test('rotas privadas e operações de escrita exigem autenticação', async () => {
  const anonimo = criarSessao();
  await anonimo.chamar('organizacoes', 401);
  await anonimo.chamar('organizacoes', 401, 'POST', dadosOrganizacao());
  await anonimo.chamar('turmas/1/inscricoes', 401, 'POST');
  await anonimo.chamar('minhas-inscricoes', 401);
});

test('organização acessa seus registros e recebe 403 para ações de outra organização', async t => {
  const { sessao: admin } = await entrarDemo('ADMIN');
  const { sessao: org, usuario } = await entrarDemo('ORGANIZACAO');
  const registros = acompanharRegistros(t, admin);
  const outraOrg = await registros.criar('organizacoes', dadosOrganizacao());
  const formacao = await registros.criar('formacoes', dadosFormacao(outraOrg.id));
  const turma = await registros.criar('turmas', dadosTurma(formacao.id));

  const { dados: visiveis } = await org.chamar('organizacoes', 200);
  assert.deepEqual(visiveis.map(item => item.id), [usuario.organizacaoId]);
  await org.chamar('organizacoes', 403, 'POST', dadosOrganizacao());
  await org.chamar('formacoes', 403, 'POST', dadosFormacao(outraOrg.id));
  await org.chamar(`turmas/${turma.id}/inscricoes`, 403);
});

test('logout exige CSRF e encerra a sessão com token válido', async () => {
  const { sessao } = await entrarDemo('ORGANIZACAO');
  await sessao.chamar('auth/logout', 403, 'POST', undefined, false);
  assert.equal((await sessao.chamar('auth/me', 200)).dados.autenticado, true);
  await sessao.chamar('auth/logout', 204, 'POST');
  assert.equal((await sessao.chamar('auth/me', 200)).dados.autenticado, false);
});

test('organização pode criar rascunhos quando pendente e fica somente leitura após suspensão', async t => {
  const { sessao: admin } = await entrarDemo('ADMIN');
  const { sessao: org, usuario } = await entrarDemo('ORGANIZACAO');
  const registros = acompanharRegistros(t, admin);
  const anonimo = criarSessao();
  const caminhoOrg = `organizacoes/${usuario.organizacaoId}`;
  const { dados: original } = await org.chamar(caminhoOrg, 200);

  t.after(async () => {
    await admin.chamar(`${caminhoOrg}/status`, 204, 'PATCH', { status: original.status });
  });

  await admin.chamar(`${caminhoOrg}/status`, 204, 'PATCH', { status: 'PENDENTE' });
  await org.chamar(caminhoOrg, 204, 'PUT', { ...original, status: 'APROVADA' });
  assert.equal((await org.chamar(caminhoOrg, 200)).dados.status, 'PENDENTE');

  const sufixo = randomUUID();
  const formacaoBase = dadosFormacao(original.id, { titulo: `Rascunho pendente ${sufixo}` });
  const formacao = await registros.criar('formacoes', formacaoBase, org);
  const turmaBase = dadosTurma(formacao.id, { vagas: 5 });
  const turma = await registros.criar('turmas', turmaBase, org);

  const { dados: catalogo } = await anonimo.chamar(`catalogo?q=${sufixo}`, 200);
  assert.deepEqual(catalogo.itens, []);

  await admin.chamar(`${caminhoOrg}/status`, 204, 'PATCH', { status: 'SUSPENSA' });
  await org.chamar('organizacoes', 200);
  await org.chamar('formacoes', 200);
  await org.chamar('turmas', 200);

  await org.chamar(caminhoOrg, 403, 'PUT', { ...original, status: 'SUSPENSA' });
  await org.chamar('formacoes', 403, 'POST', { ...formacaoBase, titulo: 'Criação bloqueada' });
  await org.chamar(`formacoes/${formacao.id}`, 403, 'PUT', { ...formacaoBase, titulo: 'Edição bloqueada' });
  await org.chamar(`formacoes/${formacao.id}`, 403, 'DELETE');
  await org.chamar('turmas', 403, 'POST', { ...turmaBase, inicio: '2030-10-11' });
  await org.chamar(`turmas/${turma.id}`, 403, 'PUT', { ...turmaBase, vagas: 6 });
  await org.chamar(`turmas/${turma.id}`, 403, 'DELETE');
  await org.chamar(`turmas/${turma.id}/inscricoes`, 403);
});

test('apenas um dos dois alunos que disputam a última vaga consegue se inscrever', async t => {
  const { sessao: admin } = await entrarDemo('ADMIN');
  const { sessao: aluno1 } = await entrarDemo('ALUNO');
  const registros = acompanharRegistros(t, admin);
  const organizacao = await registros.criar('organizacoes', dadosOrganizacao());
  const formacao = await registros.criar('formacoes', dadosFormacao(organizacao.id));
  const turma = await registros.criar('turmas', dadosTurma(formacao.id));

  const aluno2 = criarSessao();
  await aluno2.chamar('auth/cadastro', 201, 'POST', {
    nome: 'Aluno Concorrente',
    email: `aluno-race-${randomUUID()}@example.org`,
    senha: 'segredo123',
    tipo: 'ALUNO',
  });

  const alunos = [aluno1, aluno2];
  const caminho = `turmas/${turma.id}/inscricoes`;
  const resultados = await Promise.all(alunos.map(aluno => aluno.requisitar(caminho, 'POST')));
  resultados.forEach((resultado, indice) => {
    if (resultado.status === 201) registros.registrar(`inscricoes/${resultado.dados.id}`, alunos[indice]);
  });
  assert.deepEqual(resultados.map(r => r.status).sort(), [201, 409]);

  const { dados: detalhe } = await criarSessao().chamar(`catalogo/${turma.id}`, 200);
  assert.equal(detalhe.status, 'LOTADA');
  assert.equal(detalhe.vagasDisponiveis, 0);

  const vencedor = resultados.find(r => r.status === 201);
  await registros.excluir(`inscricoes/${vencedor.dados.id}`);
});

test('cadastros simultâneos do mesmo e-mail geram uma conta e um conflito', async () => {
  const email = `dup-${randomUUID()}@example.org`;
  const resultados = await Promise.all(['Pessoa A', 'Pessoa B'].map(nome => (
    criarSessao().requisitar('auth/cadastro', 'POST', {
      nome,
      email,
      senha: 'segredo123',
      tipo: 'ALUNO',
    })
  )));

  assert.deepEqual(resultados.map(r => r.status).sort(), [201, 409]);
  assert.ok(resultados.find(r => r.status === 409).dados?.campos?.email);
});

test('login devolve 429 com Retry-After ao atingir o limite de falhas', async () => {
  const sessao = criarSessao();
  const credenciais = { email: `rate-test-${randomUUID()}@example.org`, senha: 'senha-errada' };
  for (let i = 0; i < 5; i++) {
    await sessao.chamar('auth/login', 401, 'POST', credenciais);
  }
  const bloqueada = await sessao.chamar('auth/login', 429, 'POST', credenciais);
  const retryAfter = Number(bloqueada.headers.get('retry-after'));
  assert.ok(Number.isFinite(retryAfter) && retryAfter >= 1);
  assert.ok(bloqueada.dados?.mensagem);
});
