import { useCallback, useEffect, useRef, useState } from 'react';
import { api, extrairMensagemErro, isAbortError } from '../../shared/api/httpClient';
import type { FiltrosCatalogo, ItemCatalogo, RespostaCatalogo } from './catalogo.types';
import type { RespostaCriacaoInscricao } from '../../shared/types/inscricoes';

export const TAMANHO_PAGINA_CATALOGO = 24;

const catalogoVazio: RespostaCatalogo = {
  itens: [],
  areas: [],
  total: 0,
  page: 0,
  size: TAMANHO_PAGINA_CATALOGO,
};

export function useCatalogo(
  filtros: FiltrosCatalogo,
  emFixture: boolean,
  setErroCatalogo: (erro: string) => void,
) {
  const [catalogoEstado, setCatalogoEstado] = useState(catalogoVazio);
  const [totalGeral, setTotalGeral] = useState(0);
  const [carregamento, setCarregamento] = useState<'inicial' | 'mais' | null>('inicial');
  const [filtrosConcluidos, setFiltrosConcluidos] = useState<FiltrosCatalogo | null>(null);
  const requisicaoAtual = useRef<AbortController | null>(null);

  useEffect(() => () => {
    requisicaoAtual.current?.abort();
    requisicaoAtual.current = null;
  }, []);

  const carregarCatalogo = useCallback(async (pagina = 0) => {
    if (emFixture) return;

    requisicaoAtual.current?.abort();
    const controlador = new AbortController();
    requisicaoAtual.current = controlador;
    const anexar = pagina > 0;
    setErroCatalogo('');
    setCarregamento(anexar ? 'mais' : 'inicial');

    try {
      const q = filtros.q.trim();
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (filtros.area) params.set('area', filtros.area);
      if (filtros.modalidade) params.set('modalidade', filtros.modalidade);
      params.set('page', String(pagina));
      params.set('size', String(TAMANHO_PAGINA_CATALOGO));

      const resposta = await api<RespostaCatalogo>(`catalogo?${params}`, { signal: controlador.signal });
      if (controlador.signal.aborted) return;

      if (!q && !filtros.area && !filtros.modalidade) {
        setTotalGeral(resposta.total);
      }
      setCatalogoEstado(atual => ({
        ...resposta,
        itens: anexar ? [...atual.itens, ...resposta.itens] : resposta.itens,
      }));
    } catch (erro) {
      if (!controlador.signal.aborted && !isAbortError(erro)) {
        setErroCatalogo(extrairMensagemErro(erro));
      }
    } finally {
      if (requisicaoAtual.current === controlador) {
        requisicaoAtual.current = null;
        setFiltrosConcluidos(filtros);
        setCarregamento(null);
      }
    }
  }, [emFixture, filtros, setErroCatalogo]);

  function carregarMais() {
    if (carregamento === null && !requisicaoAtual.current && catalogoEstado.itens.length < catalogoEstado.total) {
      void carregarCatalogo(catalogoEstado.page + 1);
    }
  }

  function registrarInscricao(turmaId: number, criada: RespostaCriacaoInscricao) {
    setCatalogoEstado(atual => ({
      ...atual,
      itens: atual.itens.map((item): ItemCatalogo => (item.id === turmaId ? {
        ...item,
        inscrito: true,
        inscricaoId: criada.id,
        vagasDisponiveis: criada.vagasDisponiveis,
        status: criada.vagasDisponiveis === 0 ? 'LOTADA' : item.status,
      } : item)),
    }));
  }

  return { catalogoEstado, totalGeral, carregamento, filtrosConcluidos, carregarCatalogo, carregarMais, registrarInscricao };
}
