export type PapelUsuario = 'ALUNO' | 'ORGANIZACAO' | 'ADMIN';

export type StatusOrganizacao = 'PENDENTE' | 'APROVADA' | 'SUSPENSA';

export type Modalidade = 'ONLINE' | 'PRESENCIAL' | 'HIBRIDA';

export type StatusTurma = 'ABERTA' | 'LOTADA' | 'CANCELADA';

export type StatusInscricao = 'CONFIRMADA' | 'CANCELADA';

export type StatusInscricaoExibicao = StatusInscricao | 'TURMA_CANCELADA';

export type RecursoGestao = 'organizacoes' | 'formacoes' | 'turmas';

export type ModoDevFixture = 'demo' | 'worst' | 'empty' | 'one' | 'huge';

export type TipoCadastro = 'ALUNO' | 'ORGANIZACAO';

export interface UsuarioAutenticado {
  id: number;
  nome: string;
  email?: string;
  papel: PapelUsuario;
  organizacaoId: number | null;
  organizacaoStatus?: StatusOrganizacao | null;
}

export interface RespostaAuthMe {
  autenticado: boolean;
  usuario: UsuarioAutenticado | null;
}

export interface RespostaAuthSessao {
  usuario: UsuarioAutenticado;
}

export interface RespostaCsrf {
  headerName: string;
  token: string;
}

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

export type RegistroGestao = Organizacao | Formacao | Turma;

export interface DadosGestao {
  organizacoes: Organizacao[];
  formacoes: Formacao[];
  turmas: Turma[];
}

export interface ItemCatalogo {
  id: number;
  formacaoId: number;
  organizacaoId: number;
  titulo: string;
  area: string;
  descricao: string;
  cargaHoraria: number;
  inicio: string;
  horario: string;
  localAula: string | null;
  modalidade: Modalidade;
  vagas: number;
  vagasDisponiveis: number;
  status: StatusTurma;
  organizacaoNome: string;
  organizacaoCidade: string;
  organizacaoEmail: string;
  organizacaoTelefone: string | null;
  inscrito: boolean;
  inscricaoId: number | null;
}

export interface RespostaCatalogo {
  itens: ItemCatalogo[];
  areas: string[];
  total: number;
  page: number;
  size?: number;
}

export interface FiltrosCatalogo {
  q: string;
  area: string;
  modalidade: Modalidade | '';
}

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

export interface ResultadoMutacao {
  sincronizado: boolean;
}

export type ValoresPayload = Record<string, string | number | null>;
