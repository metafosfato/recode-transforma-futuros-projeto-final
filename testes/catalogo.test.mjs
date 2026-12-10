import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { criarSessao, entrarDemo } from './apoio/http.mjs';
import { acompanharRegistros, dadosFormacao, dadosOrganizacao, dadosTurma } from './apoio/registros.mjs';

test('saúde responde pelo proxy', async () => {
  const { dados } = await criarSessao().chamar('saude', 200);
  assert.equal(dados.status, 'UP');
});

test('catálogo público busca sem acentos, filtra, pagina e exibe o detalhe', async t => {
  const anonimo = criarSessao();
  const { sessao: admin } = await entrarDemo('ADMIN');
  const registros = acompanharRegistros(t, admin);
  const sufixo = randomUUID();
  const titulo = `Informática aplicada ${sufixo}`;
  const organizacao = await registros.criar('organizacoes', dadosOrganizacao());
  const formacao = await registros.criar('formacoes', dadosFormacao(organizacao.id, { titulo }));
  const turma = await registros.criar('turmas', dadosTurma(formacao.id, { vagas: 30 }));

  const { dados: catInicial } = await anonimo.chamar('catalogo', 200);
  assert.ok(Array.isArray(catInicial.itens));
  assert.ok(Array.isArray(catInicial.areas));
  assert.ok(typeof catInicial.total === 'number' && catInicial.total >= 1);

  const { dados: catCompleto } = await anonimo.chamar('catalogo?size=100', 200);
  assert.ok(catCompleto.itens.some(item => item.id === turma.id));

  const { dados: buscaSemAcento } = await anonimo.chamar('catalogo?q=informatica', 200);
  const resultado = buscaSemAcento.itens.find(item => item.id === turma.id);
  assert.ok(resultado);
  assert.equal(resultado.titulo, titulo);
  assert.equal(resultado.vagasDisponiveis, 30);
  assert.ok(resultado.horario);

  const { dados: porArea } = await anonimo.chamar('catalogo?area=Tecnologia&size=100', 200);
  assert.ok(porArea.itens.some(item => item.id === turma.id));
  assert.ok(porArea.itens.every(item => item.area === 'Tecnologia'));

  const { dados: porModalidade } = await anonimo.chamar('catalogo?modalidade=online&size=100', 200);
  assert.ok(porModalidade.itens.some(item => item.id === turma.id));
  assert.ok(porModalidade.itens.every(item => item.modalidade === 'ONLINE'));

  const filtros = `q=${sufixo}&area=Tecnologia&modalidade=online&size=1`;
  const { dados: combinada } = await anonimo.chamar(`catalogo?${filtros}`, 200);
  assert.deepEqual(combinada.itens.map(item => item.id), [turma.id]);
  assert.equal(combinada.total, 1);

  const { dados: paginaVazia } = await anonimo.chamar(`catalogo?${filtros}&page=1`, 200);
  assert.deepEqual(paginaVazia.itens, []);
  assert.equal(paginaVazia.total, 1);
  assert.deepEqual(paginaVazia.areas, catInicial.areas);

  const { dados: modalidadeDistinta } = await anonimo.chamar(
    `catalogo?q=${sufixo}&area=Tecnologia&modalidade=PRESENCIAL`, 200,
  );
  assert.deepEqual(modalidadeDistinta.itens, []);
  assert.equal(modalidadeDistinta.total, 0);
  assert.deepEqual(modalidadeDistinta.areas, catInicial.areas);

  const { dados: detalhe } = await anonimo.chamar(`catalogo/${turma.id}`, 200);
  assert.equal(detalhe.id, turma.id);
  assert.equal(detalhe.titulo, titulo);
  assert.equal(detalhe.vagasDisponiveis, 30);
  assert.equal(detalhe.status, 'ABERTA');
});

test('busca pública trata porcentagem e sublinhado como caracteres literais', async () => {
  const anonimo = criarSessao();
  const { dados: porcento } = await anonimo.chamar('catalogo?q=%25', 200);
  const { dados: sublinhado } = await anonimo.chamar('catalogo?q=_', 200);
  assert.equal(porcento.itens.length, 0);
  assert.equal(sublinhado.itens.length, 0);
});

test('admin cria, consulta, edita e exclui organização e recebe erro para e-mail inválido', async t => {
  const { sessao: admin } = await entrarDemo('ADMIN');
  const registros = acompanharRegistros(t, admin);
  const dados = dadosOrganizacao({ status: 'PENDENTE' });
  const { dados: erroEmail } = await admin.chamar(
    'organizacoes', 400, 'POST', { ...dados, email: 'formato inválido' },
  );
  assert.ok(erroEmail.campos?.email);

  const organizacao = await registros.criar('organizacoes', dados);
  const caminho = `organizacoes/${organizacao.id}`;
  await admin.chamar(caminho, 204, 'PUT', { ...dados, cidade: 'Santa Maria, RS' });
  assert.equal((await admin.chamar(caminho, 200)).dados.cidade, 'Santa Maria, RS');
  await registros.excluir(caminho);
  await admin.chamar(caminho, 404);
});

test('admin faz o CRUD de formação e a API valida vínculo e carga horária', async t => {
  const { sessao: admin } = await entrarDemo('ADMIN');
  const registros = acompanharRegistros(t, admin);
  const organizacao = await registros.criar('organizacoes', dadosOrganizacao());
  const dados = dadosFormacao(organizacao.id);

  await admin.chamar('formacoes', 409, 'POST', { ...dados, organizacaoId: Number.MAX_SAFE_INTEGER });
  const { dados: erroCarga } = await admin.chamar('formacoes', 400, 'POST', { ...dados, cargaHoraria: 12.5 });
  assert.ok(erroCarga.mensagem);

  const formacao = await registros.criar('formacoes', dados);
  const caminho = `formacoes/${formacao.id}`;
  await admin.chamar(caminho, 204, 'PUT', { ...dados, cargaHoraria: 16 });
  assert.equal((await admin.chamar(caminho, 200)).dados.cargaHoraria, 16);
  await admin.chamar(`organizacoes/${organizacao.id}`, 409, 'DELETE');
  await registros.excluir(caminho);
  await admin.chamar(caminho, 404);
});

test('admin faz o CRUD de turma e a API valida local e quantidade de vagas', async t => {
  const { sessao: admin } = await entrarDemo('ADMIN');
  const registros = acompanharRegistros(t, admin);
  const organizacao = await registros.criar('organizacoes', dadosOrganizacao());
  const formacao = await registros.criar('formacoes', dadosFormacao(organizacao.id));
  const dados = dadosTurma(formacao.id, { modalidade: 'PRESENCIAL' });

  const { dados: erroLocal } = await admin.chamar('turmas', 400, 'POST', dados);
  assert.ok(erroLocal.campos?.localAula);
  const comLocal = { ...dados, localAula: 'Rua Central, 100 — Sala 2' };
  const { dados: erroVagas } = await admin.chamar('turmas', 400, 'POST', { ...comLocal, vagas: 24.5 });
  assert.ok(erroVagas.mensagem);

  const turma = await registros.criar('turmas', comLocal);
  const caminho = `turmas/${turma.id}`;
  await admin.chamar(caminho, 204, 'PUT', { ...comLocal, modalidade: 'HIBRIDA' });
  assert.equal((await admin.chamar(caminho, 200)).dados.modalidade, 'HIBRIDA');
  await admin.chamar(`formacoes/${formacao.id}`, 409, 'DELETE');
  await registros.excluir(caminho);
  await admin.chamar(caminho, 404);
});

test('aprovar organização pendente torna sua turma visível no catálogo', async t => {
  const anonimo = criarSessao();
  const { sessao: admin } = await entrarDemo('ADMIN');
  const registros = acompanharRegistros(t, admin);
  const organizacao = await registros.criar('organizacoes', dadosOrganizacao({ status: 'PENDENTE' }));
  const sufixo = randomUUID();
  const formacao = await registros.criar('formacoes', dadosFormacao(organizacao.id, {
    titulo: `Formação em moderação ${sufixo}`,
  }));
  const turma = await registros.criar('turmas', dadosTurma(formacao.id));
  const busca = `catalogo?q=${sufixo}`;

  const { dados: antes } = await anonimo.chamar(busca, 200);
  assert.deepEqual(antes.itens, []);
  await admin.chamar(`organizacoes/${organizacao.id}/status`, 204, 'PATCH', { status: 'APROVADA' });
  const { dados: depois } = await anonimo.chamar(busca, 200);
  assert.deepEqual(depois.itens.map(item => item.id), [turma.id]);
});

test('aluno ocupa a última vaga e libera a vaga ao cancelar a inscrição', async t => {
  const { sessao: admin } = await entrarDemo('ADMIN');
  const { sessao: aluno, usuario } = await entrarDemo('ALUNO');
  const registros = acompanharRegistros(t, admin);
  const organizacao = await registros.criar('organizacoes', dadosOrganizacao());
  const formacao = await registros.criar('formacoes', dadosFormacao(organizacao.id));
  const turma = await registros.criar('turmas', dadosTurma(formacao.id));

  const caminhoInscritos = `turmas/${turma.id}/inscricoes`;
  const { dados: inscricao } = await aluno.chamar(caminhoInscritos, 201, 'POST');
  const caminhoInscricao = `inscricoes/${inscricao.id}`;
  registros.registrar(caminhoInscricao, aluno);
  assert.equal(inscricao.vagasDisponiveis, 0);
  await aluno.chamar(caminhoInscritos, 409, 'POST');

  const caminhoDetalhe = `catalogo/${turma.id}`;
  const { dados: lotada } = await aluno.chamar(caminhoDetalhe, 200);
  assert.equal(lotada.status, 'LOTADA');
  assert.equal(lotada.vagasDisponiveis, 0);
  assert.equal(lotada.inscrito, true);

  const { dados: minhas } = await aluno.chamar('minhas-inscricoes', 200);
  assert.ok(minhas.some(item => item.id === inscricao.id && item.status === 'CONFIRMADA'));

  const { dados: inscritos } = await admin.chamar(caminhoInscritos, 200);
  assert.equal(inscritos.length, 1);
  assert.equal(inscritos[0].email, usuario.email);
  await admin.chamar(`turmas/${turma.id}`, 409, 'DELETE');

  await registros.excluir(caminhoInscricao);
  const { dados: reaberta } = await aluno.chamar(caminhoDetalhe, 200);
  assert.equal(reaberta.status, 'ABERTA');
  assert.equal(reaberta.vagasDisponiveis, 1);
  assert.equal(reaberta.inscrito, false);
});
