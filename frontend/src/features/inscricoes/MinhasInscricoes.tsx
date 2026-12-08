import { useCallback, useEffect, useRef, useState } from 'react';
import { api, extrairMensagemErro, isAbortError } from '../../shared/api/httpClient';
import { dataCurta, modalidades, numeroCurto } from '../../shared/formatadores/texto';
import type { MinhaInscricaoItem, StatusInscricaoExibicao } from '../../shared/types/inscricoes';
import { DialogoModal } from '../../shared/ui/DialogoModal';

const rotulosStatus: Record<StatusInscricaoExibicao, string> = {
  CONFIRMADA: 'Confirmada',
  CANCELADA: 'Cancelada',
  TURMA_CANCELADA: 'Turma cancelada',
};

export interface MinhasInscricoesProps {
  aoNavegar: (destino: string) => void;
  aoMudarInscricoes?: () => void;
}

export function MinhasInscricoes({ aoNavegar, aoMudarInscricoes }: MinhasInscricoesProps) {
  const [itens, setItens] = useState<MinhaInscricaoItem[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [cancelando, setCancelando] = useState<MinhaInscricaoItem | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const cancelarBtnRef = useRef<HTMLButtonElement | null>(null);
  const gatilhoRef = useRef<HTMLButtonElement | null>(null);
  const statusRef = useRef<HTMLParagraphElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const carregar = useCallback(async () => {
    abortRef.current?.abort();
    const controlador = new AbortController();
    abortRef.current = controlador;

    setErro('');
    setCarregando(true);
    try {
      const lista = await api<MinhaInscricaoItem[]>('minhas-inscricoes', { signal: controlador.signal });
      setItens(lista);
    } catch (falha) {
      if (!isAbortError(falha)) {
        setErro(extrairMensagemErro(falha));
      }
    } finally {
      if (!controlador.signal.aborted) {
        setCarregando(false);
      }
    }
  }, []);

  useEffect(() => {
    void carregar();
    return () => {
      abortRef.current?.abort();
    };
  }, [carregar]);

  useEffect(() => {
    if (mensagem) {
      statusRef.current?.focus();
    }
  }, [mensagem]);

  function restaurarFoco(): void {
    requestAnimationFrame(() => {
      if (gatilhoRef.current?.isConnected) {
        gatilhoRef.current.focus();
      } else {
        statusRef.current?.focus();
      }
      gatilhoRef.current = null;
    });
  }

  async function confirmarCancelamento(): Promise<void> {
    if (!cancelando) return;
    const alvo = cancelando;
    setErro('');
    setMensagem('');
    setOcupado(true);
    try {
      await api<void>(`inscricoes/${alvo.id}`, { metodo: 'DELETE' });
      setItens(atual => atual.map(item => (
        item.id === alvo.id ? { ...item, status: 'CANCELADA' } : item
      )));
      setCancelando(null);
      setMensagem('Inscrição cancelada. A vaga voltou a ficar disponível no catálogo.');
      aoMudarInscricoes?.();
    } catch (falha) {
      setCancelando(null);
      setErro(extrairMensagemErro(falha));
      restaurarFoco();
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="limite gestao" aria-labelledby="titulo-inscricoes">
      <div className="gestao-intro">
        <h1 id="titulo-inscricoes">Minhas inscrições</h1>
        <p>Acompanhe as turmas em que você se inscreveu, confira horários e locais, ou cancele uma vaga.</p>
      </div>

      {mensagem && (
        <p ref={statusRef} className="aviso" role="status" tabIndex={-1}>
          {mensagem}
        </p>
      )}
      {erro && (
        <div className="aviso erro" role="alert">
          {erro}{' '}
          <button type="button" onClick={() => void carregar()}>Tentar novamente</button>
        </div>
      )}

      {cancelando && (
        <DialogoModal
          tituloId="titulo-cancelar-inscricao"
          ocupado={ocupado}
          focoInicialRef={cancelarBtnRef}
          aoFechar={() => {
            setCancelando(null);
            restaurarFoco();
          }}
        >
          <p id="titulo-cancelar-inscricao">
            Cancelar sua inscrição em <strong>&ldquo;{cancelando.titulo}&rdquo;</strong> ({dataCurta(cancelando.inicio)})?
          </p>
          <div className="botoes">
            <button
              ref={cancelarBtnRef}
              type="button"
              disabled={ocupado}
              onClick={() => {
                setCancelando(null);
                restaurarFoco();
              }}
            >
              Manter inscrição
            </button>
            <button
              type="button"
              className="perigo"
              disabled={ocupado}
              onClick={() => void confirmarCancelamento()}
            >
              {ocupado ? 'Cancelando…' : 'Confirmar cancelamento'}
            </button>
          </div>
        </DialogoModal>
      )}

      {carregando ? (
        <p className="aviso" role="status">Carregando suas inscrições…</p>
      ) : itens.length === 0 ? (
        <div className="estado-vazio">
          <p>Você ainda não tem inscrições em turmas.</p>
          <a
            className="botao primario"
            href="/"
            onClick={e => {
              e.preventDefault();
              aoNavegar('/');
            }}
          >
            Explorar catálogo
          </a>
        </div>
      ) : (
        <div className="grade-ofertas">
          {itens.map(item => {
            const turmaCancelada = item.turmaStatus === 'CANCELADA';
            const status: StatusInscricaoExibicao = turmaCancelada ? 'TURMA_CANCELADA' : item.status;

            return (
              <article key={item.id} className="cartao">
                <div className="cartao-cabecalho">
                  <span className={status === 'CONFIRMADA' ? 'selo-status ativa' : 'selo-status inativa'}>
                    {rotulosStatus[status]}
                  </span>
                  <span>{modalidades[item.modalidade] ?? item.modalidade}</span>
                </div>
                <h3>{item.titulo}</h3>
                <dl>
                  <div><dt>Início</dt><dd><time dateTime={item.inicio}>{dataCurta(item.inicio)}</time></dd></div>
                  <div><dt>Carga horária</dt><dd>{numeroCurto(item.cargaHoraria)} h</dd></div>
                  <div><dt>Horário</dt><dd>{item.horario}</dd></div>
                  {item.localAula && <div><dt>Local</dt><dd>{item.localAula}</dd></div>}
                </dl>
                <div className="cartao-rodape">
                  <div className="cartao-org">
                    <strong>{item.organizacaoNome}</strong>
                    <span>{item.organizacaoCidade}</span>
                    {item.organizacaoTelefone && <span>{item.organizacaoTelefone}</span>}
                  </div>
                  {!turmaCancelada && (
                    <div className="botoes">
                      <a
                        className="botao-contato"
                        href={`/turmas/${item.turmaId}`}
                        onClick={e => {
                          e.preventDefault();
                          aoNavegar(`/turmas/${item.turmaId}`);
                        }}
                      >
                        Ver turma
                      </a>
                      {status === 'CONFIRMADA' && (
                        <button
                          type="button"
                          disabled={ocupado}
                          onClick={e => {
                            gatilhoRef.current = e.currentTarget;
                            setMensagem('');
                            setErro('');
                            setCancelando(item);
                          }}
                        >
                          Cancelar vaga
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
