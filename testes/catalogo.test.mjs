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

test('catálogo público, RBAC por papel, três CRUDs e inscrição transacional via proxy', async () => {
  const anonimo = criarSessao();
  const admin = criarSessao();
  const orgSessao = criarSessao();
  const aluno = criarSessao();

  const temporarios = [];
  const criar = async (sessao, recurso, item) => {
    const { dados, local } = await sessao.chamar(recurso, 201, 'POST', item);
    temporarios.unshift(`${recurso}/${dados.id}`);
    assert.equal(local, `/api/${recurso}/${dados.id}`);
    return dados;
  };

  try {
    // 1. Catálogo público sem login
    const { dados: catInicial } = await anonimo.chamar('catalogo', 200);
    assert.equal(catInicial.itens.length, 4);
    const infoDia = catInicial.itens.find(item => item.titulo === 'Informática para o dia a dia');
    assert.ok(infoDia);
    assert.equal(infoDia.vagasDisponiveis, 30);
    assert.ok(infoDia.horario);

    const { dados: buscaSemAcento } = await anonimo.chamar('catalogo?q=informatica', 200);
    assert.ok(buscaSemAcento.itens.some(item => item.id === infoDia.id));
    await anonimo.chamar(`catalogo/${infoDia.id}`, 200);

    // 2. Bloqueio de escrita e rotas privadas sem login
    await anonimo.chamar('organizacoes', 401);
    await anonimo.chamar('organizacoes', 401, 'POST', { nome: 'X', cidade: 'Y', email: 'x@example.org' });
    await anonimo.chamar(`turmas/${infoDia.id}/inscricoes`, 401, 'POST');
    await anonimo.chamar('minhas-inscricoes', 401);

    // 3. RBAC de organização (escopo restrito + 403 cross-org)
    const { dados: loginOrg } = await orgSessao.chamar('auth/login', 200, 'POST', {
      email: 'horizonte@example.org',
      senha: 'ponte123',
    });
    assert.equal(loginOrg.usuario.papel, 'ORGANIZACAO');
    const { dados: orgsDaOrg } = await orgSessao.chamar('organizacoes', 200);
    assert.equal(orgsDaOrg.length, 1);
    assert.equal(orgsDaOrg[0].id, 1);
    await orgSessao.chamar('organizacoes', 403, 'POST', { nome: 'Outra', cidade: 'POA', email: 'outra@example.org' });
    await orgSessao.chamar('formacoes', 403, 'POST', {
      organizacaoId: 2,
      titulo: 'Invasão',
      area: 'Tecnologia',
      descricao: 'Teste cross-org',
      cargaHoraria: 10,
    });
    await orgSessao.chamar('turmas/2/inscricoes', 403);
    await orgSessao.chamar('auth/logout', 403, 'POST', undefined, false);
    assert.equal((await orgSessao.chamar('auth/me', 200)).dados.autenticado, true);
    await orgSessao.chamar('auth/logout', 204, 'POST');
    assert.equal((await orgSessao.chamar('auth/me', 200)).dados.autenticado, false);

    // 4. Login ADMIN e ciclo completo dos 3 CRUDs + moderação + validações
    const { dados: loginAdmin } = await admin.chamar('auth/login', 200, 'POST', {
      email: 'admin@ponte.local',
      senha: 'ponte123',
    });
    assert.equal(loginAdmin.usuario.papel, 'ADMIN');

    const org = {
      nome: `Organização de teste ${Date.now()}`,
      cidade: 'Alegrete, RS',
      email: 'teste@example.org',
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
    const { id: turmaId } = await criar(admin, 'turmas', turmaCompleta);
    await admin.chamar(`turmas/${turmaId}`, 204, 'PUT', { ...turmaCompleta, modalidade: 'HIBRIDA' });
    await admin.chamar(`formacoes/${formacaoId}`, 409, 'DELETE');

    // Organização pendente não aparece no catálogo até aprovação
    const { dados: antesAprovar } = await anonimo.chamar('catalogo?size=100', 200);
    assert.equal(antesAprovar.itens.some(item => item.id === turmaId), false);
    await admin.chamar(`organizacoes/${organizacaoId}/status`, 204, 'PATCH', { status: 'APROVADA' });
    const { dados: depoisAprovar } = await anonimo.chamar('catalogo?size=100', 200);
    assert.equal(depoisAprovar.itens.some(item => item.id === turmaId), true);

    const { dados: porArea } = await anonimo.chamar('catalogo?area=Tecnologia&size=100', 200);
    assert.ok(porArea.itens.some(item => item.id === turmaId));
    assert.ok(porArea.itens.every(item => item.area === 'Tecnologia'));

    const { dados: porModalidade } = await anonimo.chamar('catalogo?modalidade=hibrida&size=100', 200);
    assert.ok(porModalidade.itens.some(item => item.id === turmaId));
    assert.ok(porModalidade.itens.every(item => item.modalidade === 'HIBRIDA'));

    const { dados: porAmbos } = await anonimo.chamar('catalogo?area=Tecnologia&modalidade=HIBRIDA&size=100', 200);
    assert.ok(porAmbos.itens.some(item => item.id === turmaId));
    assert.ok(porAmbos.itens.every(item => item.area === 'Tecnologia' && item.modalidade === 'HIBRIDA'));

    // 5. Login ALUNO, inscrição na última vaga, lotação, visualização pelo admin e cancelamento
    const { dados: loginAluno } = await aluno.chamar('auth/login', 200, 'POST', {
      email: 'aluno@ponte.local',
      senha: 'ponte123',
    });
    assert.equal(loginAluno.usuario.papel, 'ALUNO');

    const { dados: inscricao } = await aluno.chamar(`turmas/${turmaId}/inscricoes`, 201, 'POST');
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
    for (const registro of temporarios) {
      await admin.chamar(registro, 204, 'DELETE').catch(() => null);
    }
  }
});
