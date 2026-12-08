export type StatusOrganizacao = 'PENDENTE' | 'APROVADA' | 'SUSPENSA';

export type Modalidade = 'ONLINE' | 'PRESENCIAL' | 'HIBRIDA';

export type StatusTurma = 'ABERTA' | 'LOTADA' | 'CANCELADA';

export interface Organizacao {
  id: number;
  nome: string;
  cidade: string;
  email: string;
  telefone: string | null;
  status: StatusOrganizacao;
}

export interface Formacao {
  id: number;
  organizacaoId: number;
  titulo: string;
  area: string;
  cargaHoraria: number;
  descricao: string;
}

export interface Turma {
  id: number;
  formacaoId: number;
  inicio: string;
  horario: string;
  localAula: string | null;
  modalidade: Modalidade;
  vagas: number;
  vagasDisponiveis?: number;
  status: StatusTurma;
}
