import assert from 'node:assert/strict';
import { test } from 'node:test';

const base = process.env.PONTE_URL ?? 'http://127.0.0.1:4173';

function criarSessao() {
  let cookie = '';

  async function requisitar(caminho, method = 'GET', body, comCsrf = true) {
    const headers = {};
    if (method !== 'GET' && comCsrf) {
      const csrfRes = await requisitar('auth/csrf', 'GET');
      assert.equal(csrfRes.status, 200);
      headers[csrfRes.dados.headerName] = csrfRes.dados.token;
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
    if (res.status !== statusEsperado) {
      throw new Error(`${method} ${caminho}: esperado ${statusEsperado}, veio ${res.status} — ${JSON.stringify(res.dados)}`);
    }
    return res;
  }

  return { requisitar, chamar };
}

test('regras de PENDENTE/SUSPENSA, corrida de vagas/e-mail, escape de LIKE e rate limit', async () => {
  const admin = criarSessao();
  const org = criarSessao();
  const anonimo = criarSessao();
  const aluno1 = criarSessao();
  const aluno2 = criarSessao();

  await admin.chamar('auth/login', 200, 'POST', {
    email: 'admin@ponte.local',
    senha: 'ponte123',
  });
  await org.chamar('auth/login', 200, 'POST', {
    email: 'horizonte@example.org',
    senha: 'ponte123',
  });

  const { dados: orgsAntes } = await org.chamar('organizacoes', 200);
  const orgOriginal = orgsAntes[0];
  assert.equal(orgOriginal.id, 1);

  let formacaoRascunhoId = null;
  let turmaRascunhoId = null;
  let orgTesteId = null;
  let formacaoTesteId = null;
  let turmaTesteId = null;
  let inscricaoVencedoraId = null;

  try {
    // 1. Organização PENDENTE pode gerenciar rascunhos fora do catálogo público
    await admin.chamar('organizacoes/1/status', 204, 'PATCH', { status: 'PENDENTE' });
    await org.chamar('organizacoes/1', 204, 'PUT', { ...orgOriginal, status: 'APROVADA' });
    const { dados: orgEditada } = await org.chamar('organizacoes/1', 200);
    assert.equal(orgEditada.status, 'PENDENTE');

    const { dados: formacaoRascunho } = await org.chamar('formacoes', 201, 'POST', {
      organizacaoId: 1,
      titulo: `Rascunho pendente ${Date.now()}`,
      area: 'Tecnologia',
      descricao: 'Formação em rascunho durante moderação.',
      cargaHoraria: 10,
    });
    formacaoRascunhoId = formacaoRascunho.id;

    const { dados: turmaRascunho } = await org.chamar('turmas', 201, 'POST', {
      formacaoId: formacaoRascunhoId,
      inicio: '2030-10-10',
      horario: 'Segundas, 19h às 21h',
      modalidade: 'ONLINE',
      vagas: 5,
    });
    turmaRascunhoId = turmaRascunho.id;

    const { dados: catPendente } = await anonimo.chamar('catalogo?size=100', 200);
    assert.equal(catPendente.itens.some(item => item.id === turmaRascunhoId), false);

    // 2. Organização SUSPENSA fica somente leitura e sem acesso à lista de inscritos
    await admin.chamar('organizacoes/1/status', 204, 'PATCH', { status: 'SUSPENSA' });

    await org.chamar('organizacoes', 200);
    await org.chamar('formacoes', 200);
    await org.chamar('turmas', 200);

    await org.chamar('organizacoes/1', 403, 'PUT', {
      nome: orgOriginal.nome,
      cidade: orgOriginal.cidade,
      email: orgOriginal.email,
      telefone: orgOriginal.telefone,
      status: 'SUSPENSA',
    });
    await org.chamar('formacoes', 403, 'POST', {
      organizacaoId: 1,
      titulo: 'Bloqueada',
      area: 'Tecnologia',
      descricao: 'Não deve criar.',
      cargaHoraria: 8,
    });
    await org.chamar(`formacoes/${formacaoRascunhoId}`, 403, 'PUT', {
      organizacaoId: 1,
      titulo: 'Bloqueada',
      area: 'Tecnologia',
      descricao: 'Não deve alterar.',
      cargaHoraria: 8,
    });
    await org.chamar(`formacoes/${formacaoRascunhoId}`, 403, 'DELETE');
    await org.chamar('turmas', 403, 'POST', {
      formacaoId: formacaoRascunhoId,
      inicio: '2030-10-11',
      horario: 'Terças, 19h',
      modalidade: 'ONLINE',
      vagas: 5,
    });
    await org.chamar(`turmas/${turmaRascunhoId}`, 403, 'PUT', {
      formacaoId: formacaoRascunhoId,
      inicio: '2030-10-10',
      horario: 'Segundas, 19h às 21h',
      modalidade: 'ONLINE',
      vagas: 6,
    });
    await org.chamar(`turmas/${turmaRascunhoId}`, 403, 'DELETE');
    await org.chamar(`turmas/${turmaRascunhoId}/inscricoes`, 403);

    // Restaura org 1 e limpa rascunho
    await admin.chamar('organizacoes/1/status', 204, 'PATCH', { status: 'APROVADA' });
    await admin.chamar(`turmas/${turmaRascunhoId}`, 204, 'DELETE');
    turmaRascunhoId = null;
    await admin.chamar(`formacoes/${formacaoRascunhoId}`, 204, 'DELETE');
    formacaoRascunhoId = null;

    // 3. Corrida de vagas simultânea (Promise.all) em turma com 1 vaga
    const sufixo = Date.now();
    const { dados: orgTeste } = await admin.chamar('organizacoes', 201, 'POST', {
      nome: `Org Concorrência ${sufixo}`,
      cidade: 'Porto Alegre, RS',
      email: `concorrencia-${sufixo}@example.org`,
      status: 'APROVADA',
    });
    orgTesteId = orgTeste.id;

    const { dados: formacaoTeste } = await admin.chamar('formacoes', 201, 'POST', {
      organizacaoId: orgTesteId,
      titulo: `Formação Concorrência ${sufixo}`,
      area: 'Tecnologia',
      descricao: 'Teste de trava de vaga.',
      cargaHoraria: 12,
    });
    formacaoTesteId = formacaoTeste.id;

    const { dados: turmaTeste } = await admin.chamar('turmas', 201, 'POST', {
      formacaoId: formacaoTesteId,
      inicio: '2030-11-15',
      horario: 'Sábados, 9h às 12h',
      modalidade: 'ONLINE',
      vagas: 1,
    });
    turmaTesteId = turmaTeste.id;

    await aluno1.chamar('auth/login', 200, 'POST', {
      email: 'aluno@ponte.local',
      senha: 'ponte123',
    });
    await aluno2.chamar('auth/cadastro', 201, 'POST', {
      nome: 'Aluno Concorrente',
      email: `aluno-race-${sufixo}@example.org`,
      senha: 'segredo123',
      tipo: 'ALUNO',
    });

    const resultadosVaga = await Promise.all([
      aluno1.requisitar(`turmas/${turmaTesteId}/inscricoes`, 'POST'),
      aluno2.requisitar(`turmas/${turmaTesteId}/inscricoes`, 'POST'),
    ]);
    const statusesVaga = resultadosVaga.map(r => r.status).sort();
    assert.deepEqual(statusesVaga, [201, 409]);

    const idxVencedor = resultadosVaga.findIndex(r => r.status === 201);
    inscricaoVencedoraId = resultadosVaga[idxVencedor].dados.id;
    const sessaoVencedora = idxVencedor === 0 ? aluno1 : aluno2;

    const { dados: detalheLotada } = await anonimo.chamar(`catalogo/${turmaTesteId}`, 200);
    assert.equal(detalheLotada.status, 'LOTADA');
    assert.equal(detalheLotada.vagasDisponiveis, 0);

    await sessaoVencedora.chamar(`inscricoes/${inscricaoVencedoraId}`, 204, 'DELETE');
    inscricaoVencedoraId = null;

    // 4. Cadastro simultâneo com o mesmo e-mail (Promise.all)
    const cadA = criarSessao();
    const cadB = criarSessao();
    const emailDuplicado = `dup-${sufixo}@example.org`;
    const resultadosCadastro = await Promise.all([
      cadA.requisitar('auth/cadastro', 'POST', {
        nome: 'Pessoa A',
        email: emailDuplicado,
        senha: 'segredo123',
        tipo: 'ALUNO',
      }),
      cadB.requisitar('auth/cadastro', 'POST', {
        nome: 'Pessoa B',
        email: emailDuplicado,
        senha: 'segredo123',
        tipo: 'ALUNO',
      }),
    ]);
    const statusesCadastro = resultadosCadastro.map(r => r.status).sort();
    assert.deepEqual(statusesCadastro, [201, 409]);
    const erroDuplicado = resultadosCadastro.find(r => r.status === 409);
    assert.ok(erroDuplicado.dados?.campos?.email);

    // 5. Escape de wildcards LIKE (% e _)
    const { dados: buscaPorcento } = await anonimo.chamar('catalogo?q=%25', 200);
    assert.equal(buscaPorcento.itens.length, 0);
    const { dados: buscaSublinhado } = await anonimo.chamar('catalogo?q=_', 200);
    assert.equal(buscaSublinhado.itens.length, 0);

    // 6. Rate limit no login por e-mail (5 falhas -> 401; 6ª -> 429 + Retry-After)
    const atacante = criarSessao();
    const emailAlvo = `rate-test-${sufixo}@example.org`;
    for (let i = 0; i < 5; i++) {
      await atacante.chamar('auth/login', 401, 'POST', {
        email: emailAlvo,
        senha: 'senha-errada',
      });
    }
    const bloqueada = await atacante.chamar('auth/login', 429, 'POST', {
      email: emailAlvo,
      senha: 'senha-errada',
    });
    const retryAfter = Number(bloqueada.headers.get('retry-after'));
    assert.ok(Number.isFinite(retryAfter) && retryAfter >= 1);
    assert.ok(bloqueada.dados?.mensagem);
  } finally {
    await admin.requisitar('organizacoes/1/status', 'PATCH', { status: orgOriginal.status }).catch(() => null);
    if (inscricaoVencedoraId) {
      await aluno1.requisitar(`inscricoes/${inscricaoVencedoraId}`, 'DELETE').catch(() => null);
      await aluno2.requisitar(`inscricoes/${inscricaoVencedoraId}`, 'DELETE').catch(() => null);
    }
    if (turmaRascunhoId) await admin.requisitar(`turmas/${turmaRascunhoId}`, 'DELETE').catch(() => null);
    if (formacaoRascunhoId) await admin.requisitar(`formacoes/${formacaoRascunhoId}`, 'DELETE').catch(() => null);
    if (turmaTesteId) await admin.requisitar(`turmas/${turmaTesteId}`, 'DELETE').catch(() => null);
    if (formacaoTesteId) await admin.requisitar(`formacoes/${formacaoTesteId}`, 'DELETE').catch(() => null);
    if (orgTesteId) await admin.requisitar(`organizacoes/${orgTesteId}`, 'DELETE').catch(() => null);
  }
});
