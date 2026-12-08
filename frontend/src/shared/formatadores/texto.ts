import type { Modalidade } from '../types/ofertas';

export const modalidades: Record<Modalidade, string> = {
  ONLINE: 'Online',
  PRESENCIAL: 'Presencial',
  HIBRIDA: 'Híbrida',
};

export const padraoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const formatoData = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: 'UTC' });
const formatoNumero = new Intl.NumberFormat('pt-BR');
const segmentador = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter('pt-BR', { granularity: 'grapheme' })
  : null;

export function hojeSaoPaulo(): string {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
}

export function dataCurta(data: string): string {
  return formatoData.format(new Date(`${data}T00:00:00Z`));
}

export function numeroCurto(valor: number | string | null | undefined): string {
  const numero = Number(valor);
  return Number.isFinite(numero) ? formatoNumero.format(numero) : String(valor ?? '');
}

export function grafemas(texto: string | null | undefined): string[] {
  const limpo = String(texto ?? '').trim();
  if (!limpo) return [];
  return segmentador
    ? [...segmentador.segment(limpo)].map(item => item.segment)
    : Array.from(limpo);
}

export function evitarViuva(texto: string | null | undefined): string {
  const limpo = String(texto ?? '').trim();
  return limpo.replace(/\s+(\S+)$/, '\u00A0$1');
}

export function resumirTexto(texto: string, limite = 160): string {
  const partes = grafemas(texto);
  if (partes.length <= limite) return partes.join('');
  const corte = partes.slice(0, limite).join('').trimEnd();
  const semUltimaIncompleta = corte.replace(/\s+\S*$/, '');
  return `${semUltimaIncompleta || corte}…`;
}

export function simplificar(texto: string | null | undefined): string {
  return String(texto ?? '').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '');
}
