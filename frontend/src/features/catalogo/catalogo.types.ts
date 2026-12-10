import type { RespostaCriacaoInscricao } from '../../shared/types/inscricoes';
import type { Modalidade, StatusTurma } from '../../shared/types/ofertas';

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
export type ResultadoInscricao =
  | { tipo: 'confirmada'; moverFoco: boolean }
  | { tipo: 'erro'; mensagem: string };

export type SolicitarInscricao = (
  turmaId: number,
  botao: HTMLButtonElement,
) => Promise<RespostaCriacaoInscricao | null>;
