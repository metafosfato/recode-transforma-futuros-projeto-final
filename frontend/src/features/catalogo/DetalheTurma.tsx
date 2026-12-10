import { useEffect, useState } from 'react';
import { api, ErroApi, extrairMensagemErro, isAbortError } from '../../shared/api/httpClient';
import { dataCurta, evitarViuva, modalidades, numeroCurto } from '../../shared/formatadores/texto';
import type { ItemCatalogo, ResultadoInscricao, SolicitarInscricao } from './catalogo.types';
import type { UsuarioAutenticado } from '../../shared/types/sessao';
import { PaginaNaoEncontrada } from '../erros/PaginaNaoEncontrada';
import { AcaoInscricao } from './AcaoInscricao';
import { AvisoInscricao } from './AvisoInscricao';

export interface DetalheTurmaProps {
  turmaId: number;
  itemFixture: ItemCatalogo | null;
  usuario: UsuarioAutenticado | null;
  ocupado: boolean;
  resultadoInscricao: ResultadoInscricao | null;
  podeVoltar: boolean;
  aoInscrever: SolicitarInscricao;
  aoNavegar: (destino: string) => void;
  aoVoltar: () => void;
}

export function DetalheTurma({
  turmaId,
  itemFixture,
  usuario,
  ocupado,
  resultadoInscricao,
  podeVoltar,
  aoInscrever,
  aoNavegar,
  aoVoltar,
}: DetalheTurmaProps) {
  const [item, setItem] = useState<ItemCatalogo | null>(itemFixture ?? null);
  const [carregando, setCarregando] = useState(!itemFixture);
  const [erro, setErro] = useState('');
  const [naoEncontrada, setNaoEncontrada] = useState(false);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (itemFixture) {
      setItem(itemFixture);
      setNaoEncontrada(false);
      setCarregando(false);
      return undefined;
    }
    const controlador = new AbortController();
    setCarregando(true);
    setErro('');
    setNaoEncontrada(false);
    api<ItemCatalogo>(`catalogo/${turmaId}`, { signal: controlador.signal })
      .then(dados => {
        if (!controlador.signal.aborted) setItem(dados);
      })
      .catch(falha => {
        if (controlador.signal.aborted || isAbortError(falha)) return;
        if (falha instanceof ErroApi && falha.status === 404) {
          setNaoEncontrada(true);
          document.title = 'Página não encontrada — Ponte de Aprendizagem';
        } else {
          setErro(extrairMensagemErro(falha));
        }
      })
      .finally(() => {
        if (!controlador.signal.aborted) setCarregando(false);
      });
    return () => {
      controlador.abort();
    };
  }, [turmaId, itemFixture]);

  const inscreverNoDetalhe: SolicitarInscricao = async (id, botao) => {
    const resultado = await aoInscrever(id, botao);
    if (resultado) {
      setItem(atual => atual && ({
        ...atual,
        inscrito: true,
        inscricaoId: resultado.id,
        vagasDisponiveis: resultado.vagasDisponiveis,
        status: resultado.vagasDisponiveis === 0 ? 'LOTADA' : atual.status,
      }));
    }
    return resultado;
  };

  async function copiarLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 3000);
    } catch {
      setCopiado(false);
    }
  }

  if (carregando) {
    return <p className="limite aviso" role="status">Carregando detalhes da turma…</p>;
  }

  if (naoEncontrada) {
    return <PaginaNaoEncontrada podeVoltar={podeVoltar} aoNavegar={aoNavegar} aoVoltar={aoVoltar} />;
  }

  if (erro || !item) {
    return (
      <section className="limite gestao">
        <div className="estado-vazio">
          <p role="alert">{erro || 'Turma não encontrada.'}</p>
          <a
            className="botao"
            href="/"
            onClick={e => {
              e.preventDefault();
              aoNavegar('/');
            }}
          >
            Voltar ao catálogo
          </a>
        </div>
      </section>
    );
  }

  const mailto = `mailto:${item.organizacaoEmail}?subject=${encodeURIComponent(`Dúvida sobre: ${item.titulo}`)}`;
  const lotada = item.vagasDisponiveis <= 0 || item.status === 'LOTADA';

  return (
    <section className="limite gestao detalhe-turma" aria-labelledby="titulo-detalhe-turma">
      <div className="detalhe-topo">
        <a
          className="botao"
          href="/"
          onClick={e => {
            e.preventDefault();
            aoNavegar('/');
          }}
        >
          Voltar ao catálogo
        </a>
        <button type="button" onClick={() => void copiarLink()}>
          {copiado ? 'Link copiado' : 'Copiar link da turma'}
        </button>
      </div>
      {copiado && <p className="aviso" role="status">Link da turma copiado para compartilhar.</p>}

      <article className="cartao detalhe-cartao">
        <div className="cartao-cabecalho">
          <span>{item.area}</span>
          <span>{modalidades[item.modalidade] ?? item.modalidade}</span>
        </div>
        <h1 id="titulo-detalhe-turma">{item.titulo}</h1>
        <p className="cartao-descricao expandida">{evitarViuva(item.descricao)}</p>

        <dl>
          <div><dt>Início</dt><dd><time dateTime={item.inicio}>{dataCurta(item.inicio)}</time></dd></div>
          <div><dt>Horário</dt><dd>{item.horario}</dd></div>
          {item.localAula && <div><dt>Local da aula</dt><dd>{item.localAula}</dd></div>}
          <div><dt>Carga horária</dt><dd>{numeroCurto(item.cargaHoraria)} h</dd></div>
          <div>
            <dt>Vagas disponíveis</dt>
            <dd>{lotada ? 'Turma lotada' : `${numeroCurto(item.vagasDisponiveis)} de ${numeroCurto(item.vagas)}`}</dd>
          </div>
        </dl>

        <div className="cartao-rodape">
          <div className="cartao-org">
            <strong>{item.organizacaoNome}</strong>
            <span>{item.organizacaoCidade}</span>
            <span>{item.organizacaoEmail}</span>
            {item.organizacaoTelefone && <span>{item.organizacaoTelefone}</span>}
          </div>
          <div className="botoes">
            <AcaoInscricao
              item={item}
              usuario={usuario}
              ocupado={ocupado}
              aoInscrever={inscreverNoDetalhe}
              aoNavegar={aoNavegar}
            />
            {item.inscrito && resultadoInscricao?.tipo !== 'confirmada' && (
              <a
                className="botao"
                href="/minhas-inscricoes"
                onClick={e => {
                  e.preventDefault();
                  aoNavegar('/minhas-inscricoes');
                }}
              >
                Gerenciar em minhas inscrições
              </a>
            )}
            <a className="botao-contato" href={mailto}>
              Enviar e-mail à organização
            </a>
          </div>
        </div>
        <AvisoInscricao resultado={resultadoInscricao} aoNavegar={aoNavegar} />
      </article>
    </section>
  );
}
