import { dataCurta, modalidades, numeroCurto } from '../../shared/formatadores/texto';
import type { DadosGestao, RecursoGestao, RegistroGestao } from './gestao.types';
import type { Formacao, StatusOrganizacao, StatusTurma } from '../../shared/types/ofertas';

export const TAMANHO_LOTE_TABELA = 25;

export const statusOrganizacaoRotulos: Record<StatusOrganizacao, string> = {
  APROVADA: 'Aprovada',
  PENDENTE: 'Pendente',
  SUSPENSA: 'Suspensa',
};

export const statusTurmaRotulos: Record<StatusTurma, string> = {
  ABERTA: 'Aberta',
  LOTADA: 'Lotada',
  CANCELADA: 'Cancelada',
};

export interface CampoConfig {
  id: string;
  rotulo: string;
  type?: 'text' | 'email' | 'number' | 'date' | 'textarea';
  maxLength?: number;
  min?: number;
  max?: number;
  required?: boolean;
  placeholder?: string;
  fonte?: 'organizacoes' | 'formacoes';
  texto?: string;
  opcoes?: ReadonlyArray<readonly [string, string]>;
  apenasLeituraOrg?: boolean;
}

export interface RecursoConfig {
  plural: string;
  singular: string;
  novo: string;
  nome: string;
  campos: readonly CampoConfig[];
}

export const ORDEM_RECURSOS: readonly RecursoGestao[] = ['organizacoes', 'formacoes', 'turmas'];

export const recursos: Record<RecursoGestao, RecursoConfig> = {
  organizacoes: {
    plural: 'Organizações',
    singular: 'Organização',
    novo: 'Nova organização',
    nome: 'nome',
    campos: [
      { id: 'nome', rotulo: 'Nome', maxLength: 120 },
      { id: 'cidade', rotulo: 'Cidade', maxLength: 120 },
      { id: 'email', rotulo: 'E-mail institucional', type: 'email', maxLength: 180 },
      { id: 'telefone', rotulo: 'Telefone / WhatsApp (opcional)', maxLength: 30, required: false },
      { id: 'status', rotulo: 'Situação', opcoes: Object.entries(statusOrganizacaoRotulos), apenasLeituraOrg: true },
    ],
  },
  formacoes: {
    plural: 'Formações',
    singular: 'Formação',
    novo: 'Nova formação',
    nome: 'titulo',
    campos: [
      { id: 'titulo', rotulo: 'Título', maxLength: 150 },
      { id: 'organizacaoId', rotulo: 'Organização', fonte: 'organizacoes', texto: 'nome' },
      { id: 'area', rotulo: 'Área', maxLength: 80 },
      { id: 'cargaHoraria', rotulo: 'Carga horária em horas', type: 'number', min: 1, max: 1000 },
      { id: 'descricao', rotulo: 'Descrição', type: 'textarea', maxLength: 600 },
    ],
  },
  turmas: {
    plural: 'Turmas',
    singular: 'Turma',
    novo: 'Nova turma',
    nome: 'inicio',
    campos: [
      { id: 'formacaoId', rotulo: 'Formação', fonte: 'formacoes', texto: 'titulo' },
      { id: 'inicio', rotulo: 'Início', type: 'date' },
      { id: 'horario', rotulo: 'Dias e horário', maxLength: 100, placeholder: 'Ex.: Terças e quintas, 19h às 21h' },
      { id: 'modalidade', rotulo: 'Modalidade', opcoes: Object.entries(modalidades) },
      { id: 'localAula', rotulo: 'Local da aula', maxLength: 200, required: false },
      { id: 'vagas', rotulo: 'Vagas', type: 'number', min: 1, max: 500 },
      { id: 'status', rotulo: 'Situação', opcoes: Object.entries(statusTurmaRotulos), required: false },
    ],
  },
};

export function obterTitulosRepetidos(formacoes: readonly Formacao[]): Set<string> {
  const contagem = new Map<string, number>();
  for (const item of formacoes) {
    contagem.set(item.titulo, (contagem.get(item.titulo) ?? 0) + 1);
  }
  return new Set([...contagem.entries()].filter(([, qtd]) => qtd > 1).map(([titulo]) => titulo));
}

export function rotuloFormacaoComOrg(
  formacaoId: number,
  dados: DadosGestao,
  repetidos: ReadonlySet<string>,
): string {
  const formacao = dados.formacoes.find(item => item.id === formacaoId);
  if (!formacao) return '—';
  if (!repetidos.has(formacao.titulo)) return formacao.titulo;
  const org = dados.organizacoes.find(item => item.id === formacao.organizacaoId);
  return org ? `${formacao.titulo} — ${org.nome}` : formacao.titulo;
}

export function obterValorCampo(registro: Partial<RegistroGestao>, campoId: string): unknown {
  return (registro as Record<string, unknown>)[campoId];
}

export function rotuloCampo(
  campo: CampoConfig,
  linha: RegistroGestao,
  dados: DadosGestao,
  repetidos: ReadonlySet<string>,
): string {
  const valor = obterValorCampo(linha, campo.id);
  if (campo.id === 'formacaoId' && typeof valor === 'number') {
    return rotuloFormacaoComOrg(valor, dados, repetidos);
  }
  if (campo.fonte && typeof valor === 'number') {
    const encontrado = dados[campo.fonte].find(item => item.id === valor);
    if (!encontrado) return '—';
    const texto = campo.texto ? (encontrado as unknown as Record<string, unknown>)[campo.texto] : undefined;
    return typeof texto === 'string' ? texto : '—';
  }
  if (campo.type === 'date' && typeof valor === 'string') return dataCurta(valor);
  if (campo.type === 'number' && (typeof valor === 'number' || typeof valor === 'string')) {
    return numeroCurto(valor);
  }
  if (campo.id === 'status' && typeof valor === 'string') {
    if (valor in statusOrganizacaoRotulos) {
      return statusOrganizacaoRotulos[valor as StatusOrganizacao];
    }
    if (valor in statusTurmaRotulos) {
      return statusTurmaRotulos[valor as StatusTurma];
    }
  }
  if (campo.opcoes && typeof valor === 'string') {
    return modalidades[valor as keyof typeof modalidades] ?? valor;
  }
  if (!valor && campo.required === false) return '—';
  return String(valor ?? '—');
}

export function descricaoRegistro(
  tipo: RecursoGestao,
  linha: RegistroGestao,
  dados: DadosGestao,
  repetidos: ReadonlySet<string>,
): string {
  if (tipo === 'organizacoes') {
    return 'nome' in linha ? linha.nome : '';
  }
  if (tipo === 'formacoes') {
    return 'titulo' in linha ? linha.titulo : '';
  }
  if ('formacaoId' in linha) {
    const tituloFormacao = rotuloFormacaoComOrg(linha.formacaoId, dados, repetidos);
    const mod = modalidades[linha.modalidade] ?? linha.modalidade;
    return `${tituloFormacao} (${dataCurta(linha.inicio)}, ${mod})`;
  }
  return '';
}
