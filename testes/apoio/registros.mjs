import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export function dadosOrganizacao(campos = {}) {
  const sufixo = randomUUID();
  return {
    nome: `Organização de teste ${sufixo}`,
    cidade: 'Alegrete, RS',
    email: `org-${sufixo}@example.org`,
    telefone: '(55) 99999-8888',
    status: 'APROVADA',
    ...campos,
  };
}

export function dadosFormacao(organizacaoId, campos = {}) {
  return {
    organizacaoId,
    titulo: 'Tecnologia na prática',
    area: 'Tecnologia',
    descricao: 'Conteúdo de teste',
    cargaHoraria: 12,
    ...campos,
  };
}

export function dadosTurma(formacaoId, campos = {}) {
  return {
    formacaoId,
    inicio: '2030-09-17',
    horario: 'Quartas, 19h às 21h',
    modalidade: 'ONLINE',
    vagas: 1,
    ...campos,
  };
}

export function acompanharRegistros(t, admin) {
  const pendentes = new Map();

  function registrar(caminho, sessao = admin) {
    pendentes.set(caminho, sessao);
  }

  async function criar(recurso, item, autor = admin) {
    const { dados, local } = await autor.chamar(recurso, 201, 'POST', item);
    const caminho = `${recurso}/${dados.id}`;
    registrar(caminho);
    assert.equal(local, `/api/${caminho}`);
    return dados;
  }

  async function excluir(caminho) {
    const sessao = pendentes.get(caminho);
    assert.ok(sessao, `Registro temporário não acompanhado: ${caminho}`);
    await sessao.chamar(caminho, 204, 'DELETE');
    pendentes.delete(caminho);
  }

  t.after(async () => {
    const falhas = [];
    for (const caminho of [...pendentes.keys()].reverse()) {
      try {
        await excluir(caminho);
      } catch (erro) {
        falhas.push(erro);
      }
    }
    if (falhas.length) throw new AggregateError(falhas, 'Falha na limpeza dos registros temporários');
  });

  return { registrar, criar, excluir };
}
