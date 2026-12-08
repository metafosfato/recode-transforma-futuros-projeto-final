import type { StatusOrganizacao } from './ofertas';

export type PapelUsuario = 'ALUNO' | 'ORGANIZACAO' | 'ADMIN';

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
