import type { TipoCadastro } from '../shared/types/sessao';

export type PaginaRota =
  | 'catalogo'
  | 'turma'
  | 'entrar'
  | 'cadastro'
  | 'inscricoes'
  | 'gestao'
  | 'naoEncontrada';

interface RotaInterpretada {
  pagina: PaginaRota;
  turmaId: number | null;
  voltar: string | null;
  tipoCadastro: TipoCadastro;
}

export function lerRotaAtual(): string {
  if (location.hash === '#gestao') {
    history.replaceState(null, '', `/gestao${location.search}`);
  } else if (location.hash === '#catalogo') {
    history.replaceState(null, '', `/${location.search}`);
  }
  return `${location.pathname}${location.search}`;
}

export function interpretarRota(urlTexto: string): RotaInterpretada {
  const url = new URL(urlTexto, location.origin);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const voltar = url.searchParams.get('voltar');
  const tipoParam = url.searchParams.get('tipo');
  const tipoCadastro: TipoCadastro = tipoParam?.toUpperCase() === 'ORGANIZACAO' ? 'ORGANIZACAO' : 'ALUNO';
  const matchTurma = path.match(/^\/turmas\/(\d+)$/);

  if (path === '/') return { pagina: 'catalogo', turmaId: null, voltar: null, tipoCadastro };
  if (matchTurma) return { pagina: 'turma', turmaId: Number(matchTurma[1]), voltar: null, tipoCadastro };
  if (path === '/entrar') return { pagina: 'entrar', turmaId: null, voltar, tipoCadastro };
  if (path === '/cadastro') return { pagina: 'cadastro', turmaId: null, voltar, tipoCadastro };
  if (path === '/minhas-inscricoes') return { pagina: 'inscricoes', turmaId: null, voltar: null, tipoCadastro };
  if (path === '/gestao') return { pagina: 'gestao', turmaId: null, voltar: null, tipoCadastro };
  return { pagina: 'naoEncontrada', turmaId: null, voltar: null, tipoCadastro };
}
