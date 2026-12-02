import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { dataCurta, modalidades, numeroCurto } from './Catalogo';

const rotulosStatus = {
  CONFIRMADA: 'Confirmada',
  CANCELADA: 'Cancelada',
  TURMA_CANCELADA: 'Turma cancelada',
};

export function MinhasInscricoes({ aoNavegar, aoMudarInscricoes }) {
  const [itens, setItens] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [cancelando, setCancelando] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const cancelarBtnRef = useRef(null);
  const gatilhoRef = useRef(null);
  const statusRef = useRef(null);

  const carregar = useCallback(async () => {
    setErro('');
    setCarregando(true);
    try {
      const lista = await api('minhas-inscricoes');
      setItens(lista);
    } catch (falha) {
      setErro(falha.message);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  useEffect(() => {
    if (cancelando) cancelarBtnRef.current?.focus();
  }, [cancelando]);

  useEffect(() => {
    if (mensagem) statusRef.current?.focus();
  }, [mensagem]);

  function restaurarFoco() {
    requestAnimationFrame(() => {
      if (gatilhoRef.current?.isConnected) {
        gatilhoRef.current.focus();
      }
      gatilhoRef.current = null;
    });
  }

  async function confirmarCancelamento() {
    if (!cancelando) return;
    setErro('');
    setMensagem('');
    setOcupado(true);
    try {
      await api(`inscricoes/${cancelando.id}`, { metodo: 'DELETE' });
      setItens(atual => atual.map(item => (
        item.id === cancelando.id ? { ...item, status: 'CANCELADA' } : item
      )));
      setCancelando(null);
      setMensagem('Inscrição cancelada. A vaga voltou a ficar disponível no catálogo.');
      aoMudarInscricoes?.();
    } catch (falha) {
      setCancelando(null);
      setErro(falha.message);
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
          <button type="button" onClick={carregar}>Tentar novamente</button>
        </div>
      )}

      {cancelando && (
        <div
          className="confirmacao"
          role="region"
          aria-labelledby="titulo-cancelar-inscricao"
          onKeyDown={e => {
            if (e.key === 'Escape' && !ocupado) {
              e.preventDefault();
              setCancelando(null);
              restaurarFoco();
            }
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
              onClick={confirmarCancelamento}
            >
              {ocupado ? 'Cancelando…' : 'Confirmar cancelamento'}
            </button>
          </div>
        </div>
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
            const status = turmaCancelada ? 'TURMA_CANCELADA' : item.status;

            return (
              <article key={item.id} className="cartao">
                <div className="cartao-cabecalho">
                  <span className={status === 'CONFIRMADA' ? 'selo-status ativa' : 'selo-status inativa'}>
                    {rotulosStatus[status] ?? status}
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
