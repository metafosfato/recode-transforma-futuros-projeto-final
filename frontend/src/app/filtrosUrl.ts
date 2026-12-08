import type { FiltrosCatalogo } from '../features/catalogo/catalogo.types';
import type { Modalidade } from '../shared/types/ofertas';
import type { ModoDevFixture } from './dev/devFixtures';

const MODALIDADES_VALIDAS = new Set<Modalidade>(['ONLINE', 'PRESENCIAL', 'HIBRIDA']);

export function lerFiltrosDaUrl(search: string): FiltrosCatalogo {
  const params = new URLSearchParams(search);
  const q = params.get('q') ?? '';
  const area = params.get('area') ?? '';
  const modRaw = (params.get('modalidade') ?? '').toUpperCase();
  const modalidade = MODALIDADES_VALIDAS.has(modRaw as Modalidade) ? (modRaw as Modalidade) : '';
  return { q, area, modalidade };
}

export function construirUrlCatalogo(
  pathname: string,
  filtros: FiltrosCatalogo,
  modoDev?: ModoDevFixture,
): string {
  const params = new URLSearchParams();
  const qLimpo = filtros.q.trim();
  if (qLimpo) params.set('q', qLimpo);
  if (filtros.area) params.set('area', filtros.area);
  if (filtros.modalidade) params.set('modalidade', filtros.modalidade);
  if (modoDev && modoDev !== 'demo') params.set('data', modoDev);
  const query = params.toString();
  const caminhoBase = pathname.replace(/\/+$/, '') || '/';
  return query ? `${caminhoBase}?${query}` : caminhoBase;
}

export function filtrosIguais(a: FiltrosCatalogo, b: FiltrosCatalogo): boolean {
  return (
    a.q.trim() === b.q.trim()
    && a.area === b.area
    && a.modalidade === b.modalidade
  );
}
