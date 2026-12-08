import type { Formacao, Organizacao, Turma } from '../../shared/types/ofertas';

export type RecursoGestao = 'organizacoes' | 'formacoes' | 'turmas';

export type RegistroGestao = Organizacao | Formacao | Turma;

export interface DadosGestao {
  organizacoes: Organizacao[];
  formacoes: Formacao[];
  turmas: Turma[];
}

export interface ResultadoMutacao {
  sincronizado: boolean;
}

export type ValoresPayload = Record<string, string | number | null>;
