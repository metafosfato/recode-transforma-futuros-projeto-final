import { useCallback, useEffect, useRef, useState } from 'react';
import { api, extrairMensagemErro } from '../../shared/api/httpClient';
import type { RespostaCriacaoInscricao } from '../../shared/types/inscricoes';
import type { ResultadoInscricao, SolicitarInscricao } from './catalogo.types';

export function useInscricao(
  registrarInscricao: (turmaId: number, inscricao: RespostaCriacaoInscricao) => void,
) {
  const [resultadoInscricao, setResultadoInscricao] = useState<ResultadoInscricao | null>(null);
  const [turmasOcupadas, setTurmasOcupadas] = useState<ReadonlySet<number>>(() => new Set());
  const pendentes = useRef(new Map<number, AbortController>());
  const pedidoVisivel = useRef<AbortController | null>(null);

  const limparAvisoInscricao = useCallback(() => {
    pedidoVisivel.current = null;
    setResultadoInscricao(null);
  }, []);

  const cancelarPendentes = useCallback(() => {
    pendentes.current.forEach(pedido => pedido.abort());
    pendentes.current.clear();
  }, []);

  useEffect(() => cancelarPendentes, [cancelarPendentes]);

  const limparSessaoInscricoes = useCallback(() => {
    limparAvisoInscricao();
    cancelarPendentes();
    setTurmasOcupadas(new Set());
  }, [cancelarPendentes, limparAvisoInscricao]);

  const inscreverNaTurma: SolicitarInscricao = async (turmaId, botao) => {
    if (pendentes.current.has(turmaId)) return null;

    const pedido = new AbortController();
    const tinhaFoco = document.activeElement === botao;
    pendentes.current.set(turmaId, pedido);
    pedidoVisivel.current = pedido;
    setTurmasOcupadas(new Set(pendentes.current.keys()));
    setResultadoInscricao(null);

    try {
      const criada = await api<RespostaCriacaoInscricao>(`turmas/${turmaId}/inscricoes`, {
        metodo: 'POST',
        signal: pedido.signal,
      });
      if (pedido.signal.aborted) return null;

      registrarInscricao(turmaId, criada);
      if (pedidoVisivel.current === pedido) {
        const foco = document.activeElement;
        setResultadoInscricao({
          tipo: 'confirmada',
          moverFoco: tinhaFoco && (foco === botao || foco === document.body),
        });
      }
      return criada;
    } catch (erro) {
      if (pedidoVisivel.current === pedido && !pedido.signal.aborted) {
        setResultadoInscricao({ tipo: 'erro', mensagem: extrairMensagemErro(erro) });
      }
      return null;
    } finally {
      if (pendentes.current.get(turmaId) === pedido) {
        pendentes.current.delete(turmaId);
        setTurmasOcupadas(new Set(pendentes.current.keys()));
      }
    }
  };

  return { resultadoInscricao, turmasOcupadas, inscreverNaTurma, limparAvisoInscricao, limparSessaoInscricoes };
}
