import { describe, expect, it } from 'vitest';
import { estadoInicialGestao, gestaoReducer } from './gestaoReducer';

describe('gestaoReducer FSM', () => {
  it('fecha modal em SALVAMENTO_CONCLUIDO mesmo quando sincronização pós-mutação falha', () => {
    const aberto = gestaoReducer(estadoInicialGestao, { type: 'ABRIR_NOVO' });
    expect(aberto.painel.modo).toBe('edicao');

    const salvando = gestaoReducer(aberto, { type: 'SALVAMENTO_INICIADO' });
    expect(salvando.statusOperacao).toBe('salvando');

    const concluido = gestaoReducer(salvando, {
      type: 'SALVAMENTO_CONCLUIDO',
      mensagem: 'Registro criado.',
      avisoSincronizacao: 'Falha ao atualizar lista.',
    });

    expect(concluido.painel.modo).toBe('fechado');
    expect(concluido.statusOperacao).toBe('ocioso');
    expect(concluido.mensagem).toBe('Registro criado.');
    expect(concluido.avisoSincronizacao).toBe('Falha ao atualizar lista.');
  });

  it('mantém editor aberto com errosServidor em SALVAMENTO_FALHOU', () => {
    const aberto = gestaoReducer(estadoInicialGestao, { type: 'ABRIR_NOVO' });
    const salvando = gestaoReducer(aberto, { type: 'SALVAMENTO_INICIADO' });
    const falhou = gestaoReducer(salvando, {
      type: 'SALVAMENTO_FALHOU',
      erro: 'Erro de validação.',
      errosServidor: { email: 'E-mail duplicado.' },
    });

    expect(falhou.painel.modo).toBe('edicao');
    expect(falhou.erro).toBe('Erro de validação.');
    expect(falhou.errosServidor).toEqual({ email: 'E-mail duplicado.' });
  });

  it('fecha confirmação em EXCLUSAO_CONCLUIDA mesmo com aviso de sincronização', () => {
    const aberto = gestaoReducer(estadoInicialGestao, {
      type: 'ABRIR_EXCLUSAO',
      registro: { id: 9, nome: 'Org', cidade: 'POA', email: 'o@e.org', telefone: null, status: 'APROVADA' },
    });
    expect(aberto.painel.modo).toBe('exclusao');

    const excluindo = gestaoReducer(aberto, { type: 'EXCLUSAO_INICIADA' });
    const concluido = gestaoReducer(excluindo, {
      type: 'EXCLUSAO_CONCLUIDA',
      mensagem: 'Registro excluído.',
      avisoSincronizacao: 'Falha no GET.',
    });

    expect(concluido.painel.modo).toBe('fechado');
    expect(concluido.statusOperacao).toBe('ocioso');
    expect(concluido.mensagem).toBe('Registro excluído.');
    expect(concluido.avisoSincronizacao).toBe('Falha no GET.');
  });
});
