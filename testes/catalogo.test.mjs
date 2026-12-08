import assert from 'node:assert/strict';
import { test } from 'node:test';

const base = process.env.PONTE_URL ?? 'http://127.0.0.1:4173';

function criarSessao() {
  let cookie = '';

  async function chamar(caminho, statusEsperado, method = 'GET', body, comCsrf = true) {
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

    if (resposta.status !== statusEsperado) {
      throw new Error(`${method} ${caminho}: esperado ${statusEsperado}, veio ${resposta.status} — ${await resposta.text()}`);
    }
    const dados = resposta.status === 204 ? null : await resposta.json();
    return { dados, local: resposta.headers.get('location') };
  }

  return { chamar };
}

test('saúde, catálogo público sem dependência de datas V4, RBAC, três CRUDs e inscrição transacional via proxy', async () => {
  const anonimo = criarSessao();
  const admin = criarSessao();
  const orgSessao = criarSessao();
  const aluno = criarSessao();
  const sufixo = Date.now();

  const temporarios = [];
  let inscricaoAtivaId = null;

  const criar = async (sessao, recurso, item) => {
    const { dados, local } = await sessao.chamar(recurso, 201, 'POST', item);
    temporarios.unshift(`${recurso}/${dados.id}`);
    assert.equal(local, `/api/${recurso}/${dados.id}`);
    return dados;
  };

  try {
    // 0. Healthcheck público da API via proxy Nginx
    const { dados: saude } = await anonimo.chamar('saude', 200);
    assert.equal(saude.status, 'UP');

    // 1. Autenticação ADMIN e criação de fixture própria no catálogo (imune à expiração da V4)
    const { dados: loginAdmin } = await admin.chamar('auth/login', 200, 'POST', {
      email: 'admin@ponte.local',
      senha: 'ponte123',
    });
    assert.equal(loginAdmin.usuario.papel, 'ADMIN');

    const orgCatalogo = await criar(admin, 'organizacoes', {
      nome: `Instituto Catálogo ${sufixo}`,
      cidade: 'Porto Alegre, RS',
      email: `catalogo-${sufixo}@example.org`,
      telefone: '(51) 99999-0101',
      status: 'APROVADA',
    });

    const tituloComAcento = `Informática aplicada ${sufixo}`;
    const formacaoCatalogo = await criar(admin, 'formacoes', {
      organizacaoId: orgCatalogo.id,
      titulo: tituloComAcento,
      area: 'Tecnologia',
      descricao: 'Formação temporária para validar catálogo público e busca sem acento.',
      cargaHoraria: 24,
    });

    const turmaCatalogo = await criar(admin, 'turmas', {
      formacaoId: formacaoCatalogo.id,
      inicio: '2030-09-17',
      horario: 'Terças e quintas, 19h às 21h',
      modalidade: 'ONLINE',
      vagas: 30,
    });

    // 2. Catálogo público sem login, busca sem acento e detalhe da turma
    const { dados: catInicial } = await anonimo.chamar('catalogo', 200);
    assert.ok(Array.isArray(catInicial.itens));
    assert.ok(Array.isArray(catInicial.areas));
    assert.ok(typeof catInicial.total === 'number' && catInicial.total >= 1);

    const { dados: catCompleto } = await anonimo.chamar('catalogo?size=100', 200);
    assert.ok(catCompleto.itens.some(item => item.id === turmaCatalogo.id));

    const { dados: buscaSemAcento } = await anonimo.chamar('catalogo?q=informatica', 200);
    const infoAplicada = buscaSemAcento.itens.find(item => item.id === turmaCatalogo.id);
    assert.ok(infoAplicada);
    assert.equal(infoAplicada.titulo, tituloComAcento);
    assert.equal(infoAplicada.vagasDisponiveis, 30);
    assert.ok(infoAplicada.horario);

    const { dados: buscaPorArea } = await anonimo.chamar('catalogo?area=Tecnologia&size=100', 200);
    assert.ok(buscaPorArea.itens.some(item => item.id === turmaCatalogo.id));
    assert.ok(buscaPorArea.itens.every(item => item.area === 'Tecnologia'));

    const { dados: buscaPorModalidade } = await anonimo.chamar('catalogo?modalidade=online&size=100', 200);
    assert.ok(buscaPorModalidade.itens.some(item => item.id === turmaCatalogo.id));
    assert.ok(buscaPorModalidade.itens.every(item => item.modalidade === 'ONLINE'));

    const filtros = `q=${sufixo}&area=Tecnologia&modalidade=online&size=1`;
    const { dados: buscaCombinada } = await anonimo.chamar(`catalogo?${filtros}`, 200);
    assert.deepEqual(buscaCombinada.itens.map(item => item.id), [turmaCatalogo.id]);
    assert.equal(buscaCombinada.total, 1);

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

    const { dados: detalhePublico } = await anonimo.chamar(`catalogo/${turmaCatalogo.id}`, 200);
    assert.equal(detalhePublico.id, turmaCatalogo.id);
    assert.equal(detalhePublico.titulo, tituloComAcento);
    assert.equal(detalhePublico.vagasDisponiveis, 30);
    assert.equal(detalhePublico.status, 'ABERTA');

    // 3. Bloqueio de escrita e rotas privadas sem login
    await anonimo.chamar('organizacoes', 401);
    await anonimo.chamar('organizacoes', 401, 'POST', { nome: 'X', cidade: 'Y', email: 'x@example.org' });
    await anonimo.chamar(`turmas/${turmaCatalogo.id}/inscricoes`, 401, 'POST');
    await anonimo.chamar('minhas-inscricoes', 401);

    // 4. RBAC de organização (escopo restrito + 403 cross-org + CSRF no logout)
    const { dados: loginOrg } = await orgSessao.chamar('auth/login', 200, 'POST', {
      email: 'horizonte@example.org',
      senha: 'ponte123',
    });
    assert.equal(loginOrg.usuario.papel, 'ORGANIZACAO');
    const { dados: orgsDaOrg } = await orgSessao.chamar('organizacoes', 200);
    assert.equal(orgsDaOrg.length, 1);
    assert.equal(orgsDaOrg[0].id, 1);
    await orgSessao.chamar('organizacoes', 403, 'POST', {
      nome: 'Outra',
      cidade: 'POA',
      email: `outra-${sufixo}@example.org`,
    });
    await orgSessao.chamar('formacoes', 403, 'POST', {
      organizacaoId: orgCatalogo.id,
      titulo: 'Invasão',
      area: 'Tecnologia',
      descricao: 'Teste cross-org',
      cargaHoraria: 10,
    });
    await orgSessao.chamar(`turmas/${turmaCatalogo.id}/inscricoes`, 403);
    await orgSessao.chamar('auth/logout', 403, 'POST', undefined, false);
    assert.equal((await orgSessao.chamar('auth/me', 200)).dados.autenticado, true);
    await orgSessao.chamar('auth/logout', 204, 'POST');
    assert.equal((await orgSessao.chamar('auth/me', 200)).dados.autenticado, false);

    // 5. Ciclo completo dos 3 CRUDs + rejeição de frações + validação condicional + moderação
    const org = {
      nome: `Organização de teste ${sufixo}`,
      cidade: 'Alegrete, RS',
      email: `teste-${sufixo}@example.org`,
      telefone: '(55) 99999-8888',
      status: 'PENDENTE',
    };
    const { dados: erroEmail } = await admin.chamar('organizacoes', 400, 'POST', { ...org, email: 'formato inválido' });
    assert.ok(erroEmail.campos?.email);

    const { id: organizacaoId } = await criar(admin, 'organizacoes', org);
    const novaOrg = { ...org, cidade: 'Santa Maria, RS' };
    await admin.chamar(`organizacoes/${organizacaoId}`, 204, 'PUT', novaOrg);

    const formacao = {
      organizacaoId,
      titulo: 'Tecnologia na prática',
      area: 'Tecnologia',
      descricao: 'Conteúdo de teste',
      cargaHoraria: 12,
    };
    await admin.chamar('formacoes', 409, 'POST', { ...formacao, organizacaoId: Number.MAX_SAFE_INTEGER });
    const { dados: erroCargaFracao } = await admin.chamar('formacoes', 400, 'POST', {
      ...formacao,
      cargaHoraria: 12.5,
    });
    assert.ok(erroCargaFracao.mensagem);

    const { id: formacaoId } = await criar(admin, 'formacoes', formacao);
    await admin.chamar(`formacoes/${formacaoId}`, 204, 'PUT', { ...formacao, cargaHoraria: 16 });
    assert.equal((await admin.chamar(`formacoes/${formacaoId}`, 200)).dados.cargaHoraria, 16);
    await admin.chamar(`organizacoes/${organizacaoId}`, 409, 'DELETE');

    const turmaBase = {
      formacaoId,
      inicio: '2030-09-17',
      horario: 'Quartas, 19h às 21h',
      modalidade: 'PRESENCIAL',
      vagas: 1,
    };
    const { dados: erroLocal } = await admin.chamar('turmas', 400, 'POST', turmaBase);
    assert.ok(erroLocal.campos?.localAula);

    const turmaCompleta = { ...turmaBase, localAula: 'Rua Central, 100 — Sala 2' };
    const { dados: erroVagasFracao } = await admin.chamar('turmas', 400, 'POST', {
      ...turmaCompleta,
      vagas: 24.5,
    });
    assert.ok(erroVagasFracao.mensagem);

    const { id: turmaId } = await criar(admin, 'turmas', turmaCompleta);
    await admin.chamar(`turmas/${turmaId}`, 204, 'PUT', { ...turmaCompleta, modalidade: 'HIBRIDA' });
    await admin.chamar(`formacoes/${formacaoId}`, 409, 'DELETE');

    // Organização pendente não aparece no catálogo até aprovação
    const { dados: antesAprovar } = await anonimo.chamar('catalogo?size=100', 200);
    assert.equal(antesAprovar.itens.some(item => item.id === turmaId), false);
    await admin.chamar(`organizacoes/${organizacaoId}/status`, 204, 'PATCH', { status: 'APROVADA' });
    const { dados: depoisAprovar } = await anonimo.chamar('catalogo?size=100', 200);
    assert.equal(depoisAprovar.itens.some(item => item.id === turmaId), true);

    // 6. Login ALUNO, inscrição na última vaga, lotação, visualização pelo admin e cancelamento
    const { dados: loginAluno } = await aluno.chamar('auth/login', 200, 'POST', {
      email: 'aluno@ponte.local',
      senha: 'ponte123',
    });
    assert.equal(loginAluno.usuario.papel, 'ALUNO');

    const { dados: inscricao } = await aluno.chamar(`turmas/${turmaId}/inscricoes`, 201, 'POST');
    inscricaoAtivaId = inscricao.id;
    assert.equal(inscricao.vagasDisponiveis, 0);
    await aluno.chamar(`turmas/${turmaId}/inscricoes`, 409, 'POST');

    const { dados: detalheLotada } = await aluno.chamar(`catalogo/${turmaId}`, 200);
    assert.equal(detalheLotada.status, 'LOTADA');
    assert.equal(detalheLotada.vagasDisponiveis, 0);
    assert.equal(detalheLotada.inscrito, true);

    const { dados: minhas } = await aluno.chamar('minhas-inscricoes', 200);
    assert.ok(minhas.some(item => item.id === inscricao.id && item.status === 'CONFIRMADA'));

    // Admin vê inscrito e é impedido de excluir turma com inscrição ativa
    const { dados: inscritosTurma } = await admin.chamar(`turmas/${turmaId}/inscricoes`, 200);
    assert.equal(inscritosTurma.length, 1);
    assert.equal(inscritosTurma[0].email, 'aluno@ponte.local');
    await admin.chamar(`turmas/${turmaId}`, 409, 'DELETE');

    // Aluno cancela e vaga reabre
    await aluno.chamar(`inscricoes/${inscricao.id}`, 204, 'DELETE');
    inscricaoAtivaId = null;
    const { dados: detalheReaberta } = await aluno.chamar(`catalogo/${turmaId}`, 200);
    assert.equal(detalheReaberta.status, 'ABERTA');
    assert.equal(detalheReaberta.vagasDisponiveis, 1);
    assert.equal(detalheReaberta.inscrito, false);

    // Limpeza completa dos registros temporários
    while (temporarios.length) {
      const registro = temporarios[0];
      await admin.chamar(registro, 204, 'DELETE');
      temporarios.shift();
      await admin.chamar(registro, 404);
    }
  } finally {
    if (inscricaoAtivaId !== null) {
      await aluno.chamar(`inscricoes/${inscricaoAtivaId}`, 204, 'DELETE').catch(() => null);
    }
    for (const registro of temporarios) {
      await admin.chamar(registro, 204, 'DELETE').catch(() => null);
    }
  }
});
