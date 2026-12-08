import type { InscritoTurma } from '../../shared/types/inscricoes';
import type { RecursoGestao, RegistroGestao } from './gestao.types';
import type { Turma } from '../../shared/types/ofertas';
import { TAMANHO_LOTE_TABELA } from './configRecursos';

export type PainelGestao =
  | { modo: 'fechado' }
  | { modo: 'edicao'; registro: Partial<RegistroGestao> }
  | { modo: 'exclusao'; registro: RegistroGestao }
  | { modo: 'inscritos'; turma: Turma; rotulo: string; lista: InscritoTurma[] };

export type StatusOperacaoGestao =
  | 'ocioso'
  | 'salvando'
  | 'excluindo'
  | 'moderando'
  | 'carregandoInscritos'
  | 'sincronizando';

export interface EstadoGestao {
  tipo: RecursoGestao;
  busca: string;
  limiteTabela: number;
  painel: PainelGestao;
  statusOperacao: StatusOperacaoGestao;
  mensagem: string;
  erro: string;
  avisoSincronizacao: string;
  errosServidor: Record<string, string> | null;
}

export type AcaoGestao =
  | { type: 'TROCAR_ABA'; tipo: RecursoGestao }
  | { type: 'ALTERAR_BUSCA'; busca: string }
  | { type: 'MOSTRAR_MAIS' }
  | { type: 'RESETAR_LOTE' }
  | { type: 'ABRIR_NOVO' }
  | { type: 'ABRIR_EDICAO'; registro: RegistroGestao }
  | { type: 'ABRIR_EXCLUSAO'; registro: RegistroGestao }
  | { type: 'ABRIR_CADASTRO_PAI'; tipo: RecursoGestao }
  | { type: 'FECHAR_PAINEL'; limparAvisos?: boolean }
  | { type: 'ABRIR_INSCRITOS_INICIO' }
  | { type: 'ABRIR_INSCRITOS_SUCESSO'; turma: Turma; rotulo: string; lista: InscritoTurma[] }
  | { type: 'ABRIR_INSCRITOS_ERRO'; erro: string }
  | { type: 'SALVAMENTO_INICIADO' }
  | { type: 'SALVAMENTO_CONCLUIDO'; mensagem: string; avisoSincronizacao?: string }
  | { type: 'SALVAMENTO_FALHOU'; erro: string; errosServidor?: Record<string, string> | null }
  | { type: 'EXCLUSAO_INICIADA' }
  | { type: 'EXCLUSAO_CONCLUIDA'; mensagem: string; avisoSincronizacao?: string }
  | { type: 'EXCLUSAO_FALHOU'; erro: string }
  | { type: 'MODERACAO_INICIADA' }
  | { type: 'MODERACAO_CONCLUIDA'; mensagem: string; avisoSincronizacao?: string }
  | { type: 'MODERACAO_FALHOU'; erro: string }
  | { type: 'SINCRONIZACAO_INICIADA' }
  | { type: 'SINCRONIZACAO_CONCLUIDA'; mensagem?: string }
  | { type: 'SINCRONIZACAO_FALHOU'; erro: string }
  | { type: 'FORCAR_SOMENTE_LEITURA' }
  | { type: 'LIMPAR_AVISOS' };

export const estadoInicialGestao: EstadoGestao = {
  tipo: 'organizacoes',
  busca: '',
  limiteTabela: TAMANHO_LOTE_TABELA,
  painel: { modo: 'fechado' },
  statusOperacao: 'ocioso',
  mensagem: '',
  erro: '',
  avisoSincronizacao: '',
  errosServidor: null,
};

export function gestaoReducer(estado: EstadoGestao, acao: AcaoGestao): EstadoGestao {
  switch (acao.type) {
    case 'TROCAR_ABA':
      return {
        ...estado,
        tipo: acao.tipo,
        busca: '',
        limiteTabela: TAMANHO_LOTE_TABELA,
        painel: { modo: 'fechado' },
        mensagem: '',
        erro: '',
        avisoSincronizacao: '',
        errosServidor: null,
      };
    case 'ALTERAR_BUSCA':
      return {
        ...estado,
        busca: acao.busca,
        limiteTabela: TAMANHO_LOTE_TABELA,
      };
    case 'MOSTRAR_MAIS':
      return {
        ...estado,
        limiteTabela: estado.limiteTabela + TAMANHO_LOTE_TABELA,
      };
    case 'RESETAR_LOTE':
      return {
        ...estado,
        limiteTabela: TAMANHO_LOTE_TABELA,
      };
    case 'ABRIR_NOVO':
      return {
        ...estado,
        painel: { modo: 'edicao', registro: {} },
        mensagem: '',
        erro: '',
        errosServidor: null,
      };
    case 'ABRIR_EDICAO':
      return {
        ...estado,
        painel: { modo: 'edicao', registro: acao.registro },
        mensagem: '',
        erro: '',
        errosServidor: null,
      };
    case 'ABRIR_EXCLUSAO':
      return {
        ...estado,
        painel: { modo: 'exclusao', registro: acao.registro },
        mensagem: '',
        erro: '',
        errosServidor: null,
      };
    case 'ABRIR_CADASTRO_PAI':
      return {
        ...estado,
        tipo: acao.tipo,
        busca: '',
        limiteTabela: TAMANHO_LOTE_TABELA,
        painel: { modo: 'edicao', registro: {} },
        mensagem: '',
        erro: '',
        avisoSincronizacao: '',
        errosServidor: null,
      };
    case 'FECHAR_PAINEL':
      return {
        ...estado,
        painel: { modo: 'fechado' },
        ...(acao.limparAvisos ? { mensagem: '', erro: '', errosServidor: null } : {}),
      };
    case 'ABRIR_INSCRITOS_INICIO':
      return {
        ...estado,
        painel: { modo: 'fechado' },
        statusOperacao: 'carregandoInscritos',
        mensagem: '',
        erro: '',
        errosServidor: null,
      };
    case 'ABRIR_INSCRITOS_SUCESSO':
      return {
        ...estado,
        statusOperacao: 'ocioso',
        painel: { modo: 'inscritos', turma: acao.turma, rotulo: acao.rotulo, lista: acao.lista },
      };
    case 'ABRIR_INSCRITOS_ERRO':
      return {
        ...estado,
        statusOperacao: 'ocioso',
        erro: acao.erro,
      };
    case 'SALVAMENTO_INICIADO':
      return {
        ...estado,
        statusOperacao: 'salvando',
        mensagem: '',
        erro: '',
        avisoSincronizacao: '',
        errosServidor: null,
      };
    case 'SALVAMENTO_CONCLUIDO':
      return {
        ...estado,
        painel: { modo: 'fechado' },
        statusOperacao: 'ocioso',
        mensagem: acao.mensagem,
        erro: '',
        avisoSincronizacao: acao.avisoSincronizacao ?? '',
        errosServidor: null,
      };
    case 'SALVAMENTO_FALHOU':
      return {
        ...estado,
        statusOperacao: 'ocioso',
        erro: acao.erro,
        errosServidor: acao.errosServidor ?? null,
      };
    case 'EXCLUSAO_INICIADA':
      return {
        ...estado,
        statusOperacao: 'excluindo',
        mensagem: '',
        erro: '',
        avisoSincronizacao: '',
        errosServidor: null,
      };
    case 'EXCLUSAO_CONCLUIDA':
      return {
        ...estado,
        painel: { modo: 'fechado' },
        statusOperacao: 'ocioso',
        mensagem: acao.mensagem,
        erro: '',
        avisoSincronizacao: acao.avisoSincronizacao ?? '',
        errosServidor: null,
      };
    case 'EXCLUSAO_FALHOU':
      return {
        ...estado,
        painel: { modo: 'fechado' },
        statusOperacao: 'ocioso',
        erro: acao.erro,
      };
    case 'MODERACAO_INICIADA':
      return {
        ...estado,
        statusOperacao: 'moderando',
        mensagem: '',
        erro: '',
        avisoSincronizacao: '',
        errosServidor: null,
      };
    case 'MODERACAO_CONCLUIDA':
      return {
        ...estado,
        statusOperacao: 'ocioso',
        mensagem: acao.mensagem,
        erro: '',
        avisoSincronizacao: acao.avisoSincronizacao ?? '',
      };
    case 'MODERACAO_FALHOU':
      return {
        ...estado,
        statusOperacao: 'ocioso',
        erro: acao.erro,
      };
    case 'SINCRONIZACAO_INICIADA':
      return {
        ...estado,
        statusOperacao: 'sincronizando',
        erro: '',
      };
    case 'SINCRONIZACAO_CONCLUIDA':
      return {
        ...estado,
        statusOperacao: 'ocioso',
        avisoSincronizacao: '',
        ...(acao.mensagem ? { mensagem: acao.mensagem } : {}),
      };
    case 'SINCRONIZACAO_FALHOU':
      return {
        ...estado,
        statusOperacao: 'ocioso',
        avisoSincronizacao: acao.erro,
      };
    case 'FORCAR_SOMENTE_LEITURA':
      return {
        ...estado,
        painel: { modo: 'fechado' },
        errosServidor: null,
      };
    case 'LIMPAR_AVISOS':
      return {
        ...estado,
        mensagem: '',
        erro: '',
        errosServidor: null,
      };
  }
}
