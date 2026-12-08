import type { Modalidade, StatusTurma } from './ofertas';

export type StatusInscricao = 'CONFIRMADA' | 'CANCELADA';

export type StatusInscricaoExibicao = StatusInscricao | 'TURMA_CANCELADA';

export interface MinhaInscricaoItem {
  id: number;
  turmaId: number;
  turmaStatus: StatusTurma;
  status: StatusInscricao;
  titulo: string;
  modalidade: Modalidade;
  inicio: string;
  cargaHoraria: number;
  horario: string;
  localAula: string | null;
  organizacaoNome: string;
  organizacaoCidade: string;
  organizacaoTelefone: string | null;
}

export interface InscritoTurma {
  id: number;
  nome: string;
  email: string;
  status: StatusInscricao;
}

export interface RespostaCriacaoInscricao {
  id: number;
  vagasDisponiveis: number;
}
