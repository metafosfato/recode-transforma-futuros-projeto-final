import { useEffect, useState } from 'react';
import { api } from './api';
import { PaginaNaoEncontrada } from './PaginaNaoEncontrada';

export const modalidades = {
  ONLINE: 'Online',
  PRESENCIAL: 'Presencial',
  HIBRIDA: 'Híbrida',
};

const formatoData = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: 'UTC' });
const formatoNumero = new Intl.NumberFormat('pt-BR');
const segmentador = typeof Intl !== 'undefined' && Intl.Segmenter
  ? new Intl.Segmenter('pt-BR', { granularity: 'grapheme' })
  : null;

export function hojeSaoPaulo() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
}

export function dataCurta(data) {
  return formatoData.format(new Date(`${data}T00:00:00Z`));
}

export function numeroCurto(valor) {
  const numero = Number(valor);
  return Number.isFinite(numero) ? formatoNumero.format(numero) : String(valor ?? '');
}

function grafemas(texto) {
  const limpo = String(texto ?? '').trim();
  if (!limpo) return [];
  return segmentador
    ? [...segmentador.segment(limpo)].map(item => item.segment)
    : Array.from(limpo);
}

export function evitarViuva(texto) {
  const limpo = String(texto ?? '').trim();
  return limpo.replace(/\s+(\S+)$/, '\u00A0$1');
}

function resumirTexto(texto, limite = 160) {
  const partes = grafemas(texto);
  if (partes.length <= limite) return partes.join('');
  const corte = partes.slice(0, limite).join('').trimEnd();
  const semUltimaIncompleta = corte.replace(/\s+\S*$/, '');
  return `${semUltimaIncompleta || corte}…`;
}

function AcaoInscricao({ item, usuario, ocupadoId, aoInscrever, aoNavegar }) {
  const lotada = item.vagasDisponiveis <= 0 || item.status === 'LOTADA';
  const hoje = hojeSaoPaulo();
  const encerrada = item.inicio < hoje || item.status === 'CANCELADA';

  if (encerrada) {
    return <span className="selo-status inativa">Encerrada</span>;
  }

  if (usuario?.papel === 'ALUNO') {
    if (item.inscrito) {
      return <span className="selo-status ativa">Inscrito</span>;
    }
    if (lotada) {
      return <button type="button" disabled>Turma lotada</button>;
    }
    return (
      <button
        type="button"
        className="primario"
        disabled={ocupadoId === item.id}
        onClick={() => aoInscrever(item.id)}
      >
        {ocupadoId === item.id ? 'Inscrevendo…' : 'Inscrever-se'}
      </button>
    );
  }

  if (!usuario) {
    if (lotada) {
      return <span className="selo-status inativa">Turma lotada</span>;
    }
    const destino = `/entrar?voltar=${encodeURIComponent(`/turmas/${item.id}`)}`;
    return (
      <a
        className="botao primario"
        href={destino}
        onClick={e => {
          e.preventDefault();
          aoNavegar(destino);
        }}
      >
        Entrar para se inscrever
      </a>
    );
  }

  return null;
}

function CartaoTurma({ item, usuario, ocupadoId, aoInscrever, aoNavegar }) {
  const [expandida, setExpandida] = useState(false);
  const longa = grafemas(item.descricao).length > 160;
  const textoVisivel = evitarViuva(
    longa && !expandida ? resumirTexto(item.descricao) : item.descricao
  );
  const lotada = item.vagasDisponiveis <= 0 || item.status === 'LOTADA';

  return (
    <article className="cartao">
      <div className="cartao-cabecalho">
        <span>{item.area}</span>
        <span>{modalidades[item.modalidade] ?? item.modalidade}</span>
      </div>
      <h3>
        <a
          className="link-titulo"
          href={`/turmas/${item.id}`}
          onClick={e => {
            e.preventDefault();
            aoNavegar(`/turmas/${item.id}`);
          }}
        >
          {item.titulo}
        </a>
      </h3>
      <p
        id={`descricao-${item.id}`}
        className={expandida ? 'cartao-descricao expandida' : 'cartao-descricao'}
      >
        {textoVisivel}
      </p>
      {longa && (
        <button
          type="button"
          className="botao-leitura"
          aria-expanded={expandida}
          aria-controls={`descricao-${item.id}`}
          onClick={() => setExpandida(atual => !atual)}
        >
          {expandida ? 'Recolher descrição' : 'Ler descrição completa'}
        </button>
      )}
      <dl>
        <div><dt>Início</dt><dd><time dateTime={item.inicio}>{dataCurta(item.inicio)}</time></dd></div>
        <div><dt>Horário</dt><dd>{item.horario}</dd></div>
        {item.localAula && <div><dt>Local</dt><dd>{item.localAula}</dd></div>}
        <div><dt>Carga horária</dt><dd>{numeroCurto(item.cargaHoraria)} h</dd></div>
        <div>
          <dt>{item.vagasDisponiveis === 1 ? 'Vaga restante' : 'Vagas restantes'}</dt>
          <dd>{lotada ? 'Lotada' : `${numeroCurto(item.vagasDisponiveis)} de ${numeroCurto(item.vagas)}`}</dd>
        </div>
      </dl>
      <div className="cartao-rodape">
        <div className="cartao-org">
          <strong>{item.organizacaoNome}</strong>
          <span>{item.organizacaoCidade}</span>
        </div>
        <div className="botoes">
          <AcaoInscricao
            item={item}
            usuario={usuario}
            ocupadoId={ocupadoId}
            aoInscrever={aoInscrever}
            aoNavegar={aoNavegar}
          />
          <a
            className="botao-contato"
            href={`/turmas/${item.id}`}
            onClick={e => {
              e.preventDefault();
              aoNavegar(`/turmas/${item.id}`);
            }}
          >
            Detalhes
          </a>
        </div>
      </div>
    </article>
  );
}

export function Catalogo({
  itens,
  areas,
  total,
  totalGeral = 0,
  carregando,
  usuario,
  filtros,
  ocupadoId,
  avisoCatalogo,
  erroCatalogo,
  aoAlterarFiltros,
  aoCarregarMais,
  aoInscrever,
  aoNavegar,
}) {
  const temFiltros = Boolean(filtros.q || filtros.area || filtros.modalidade);

  const acaoSecundariaHero = usuario?.papel === 'ADMIN'
    ? { rotulo: 'Gerenciar ofertas', destino: '/gestao' }
    : usuario?.papel === 'ORGANIZACAO'
      ? { rotulo: 'Minha organização', destino: '/gestao' }
      : usuario?.papel === 'ALUNO'
        ? { rotulo: 'Minhas inscrições', destino: '/minhas-inscricoes' }
        : { rotulo: 'Divulgar formação', destino: '/cadastro?tipo=organizacao' };

  const acaoChamadaOds = usuario?.papel === 'ADMIN'
    ? { rotulo: 'Gerenciar organizações', destino: '/gestao', ancora: false }
    : usuario?.papel === 'ORGANIZACAO'
      ? { rotulo: 'Acessar minha organização', destino: '/gestao', ancora: false }
      : usuario?.papel === 'ALUNO'
        ? { rotulo: 'Explorar turmas abertas', destino: '#ofertas', ancora: true }
        : { rotulo: 'Cadastrar organização', destino: '/cadastro?tipo=organizacao', ancora: false };

  function limparFiltros() {
    aoAlterarFiltros({ q: '', area: '', modalidade: '' });
  }

  return (
    <>
      <section className="limite destaque" aria-labelledby="titulo-principal">
        <div className="destaque-texto">
          <h1 id="titulo-principal">Aprender abre caminhos.</h1>
          <p>
            {evitarViuva(
              'Formações gratuitas para adultos (18+) em tecnologia, carreira e empreendedorismo, oferecidas por organizações da sua região.'
            )}
          </p>
          <div className="botoes destaque-acoes">
            <a className="botao destaque-cta" href="#ofertas">
              Explorar turmas
              <svg
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 5v14" />
                <path d="m19 12-7 7-7-7" />
              </svg>
            </a>
            <a
              className="botao botao-fantasma-claro"
              href={acaoSecundariaHero.destino}
              onClick={e => {
                e.preventDefault();
                aoNavegar(acaoSecundariaHero.destino);
              }}
            >
              {acaoSecundariaHero.rotulo}
            </a>
          </div>

          {totalGeral > 0 ? (
            <dl className="destaque-indicadores" aria-label="Resumo da plataforma">
              <div>
                <dd>{numeroCurto(totalGeral)}</dd>
                <dt>{totalGeral === 1 ? 'turma aberta' : 'turmas abertas'}</dt>
              </div>
              {areas.length > 0 && (
                <div>
                  <dd>{numeroCurto(areas.length)}</dd>
                  <dt>{areas.length === 1 ? 'área ativa' : 'áreas ativas'}</dt>
                </div>
              )}
              <div>
                <dd>100%</dd>
                <dt>gratuitas · 18+</dt>
              </div>
            </dl>
          ) : !carregando ? (
            <p className="destaque-selo-fixo">
              Gratuitas · Para adultos (18+) · Consulta aberta sem login
            </p>
          ) : null}
        </div>
        <img
          className="destaque-foto"
          src="/aula.jpg"
          alt="Pessoas adultas aprendendo a usar computadores em uma sala de aula"
          width="1300"
          height="867"
          decoding="async"
          fetchPriority="high"
        />
      </section>

      <section className="limite trilhas-home" aria-labelledby="titulo-trilhas">
        <div className="secao-cabecalho">
          <h2 id="titulo-trilhas">Como a Ponte funciona</h2>
          <p>Consulta aberta sem barreira e reserva real de vagas em cada turma.</p>
        </div>

        <div className="grade-trilhas">
          <article className="cartao-trilha">
            <h3>Para quem quer estudar</h3>
            <ol className="passos-trilha">
              <li>
                <div>
                  <strong>Consulte sem cadastro.</strong> Busque formações abertas por área, cidade ou modalidade.
                </div>
              </li>
              <li>
                <div>
                  <strong>Garanta sua vaga.</strong> Crie sua conta gratuita de aluno e confirme a inscrição na hora.
                </div>
              </li>
              <li>
                <div>
                  <strong>Acompanhe ou libere.</strong> Veja dias, horários e local em Minhas inscrições ou cancele para reabrir a vaga.
                </div>
              </li>
            </ol>
          </article>

          <article className="cartao-trilha">
            <h3>Para organizações parceiras</h3>
            <ol className="passos-trilha">
              <li>
                <div>
                  <strong>Cadastre sua instituição.</strong> Informe cidade e contato institucional para validação da coordenação.
                </div>
              </li>
              <li>
                <div>
                  <strong>Estruture suas ofertas.</strong> Monte rascunhos de formações e turmas já durante o período de análise.
                </div>
              </li>
              <li>
                <div>
                  <strong>Gerencie os inscritos.</strong> Após a aprovação, suas turmas entram no catálogo público com controle automático de vagas.
                </div>
              </li>
            </ol>
          </article>
        </div>
      </section>

      <section className="limite ofertas" id="ofertas" aria-labelledby="titulo-ofertas">
        <div className="secao-cabecalho">
          <h2 id="titulo-ofertas">Próximas turmas</h2>
          <p aria-live="polite">
            {numeroCurto(total)} {total === 1 ? 'turma encontrada' : 'turmas encontradas'}
          </p>
        </div>

        <div className="filtros">
          <div className="campo-filtro">
            <label htmlFor="filtro-busca">Buscar formação</label>
            <input
              id="filtro-busca"
              type="search"
              enterKeyHint="search"
              placeholder="Título, área ou cidade"
              value={filtros.q}
              onChange={e => aoAlterarFiltros({ ...filtros, q: e.target.value })}
            />
          </div>
          <div className="campo-filtro">
            <label htmlFor="filtro-area">Área</label>
            <select
              id="filtro-area"
              value={filtros.area}
              onChange={e => aoAlterarFiltros({ ...filtros, area: e.target.value })}
            >
              <option value="">Todas</option>
              {areas.map(nome => <option key={nome} value={nome}>{nome}</option>)}
            </select>
          </div>
          <div className="campo-filtro">
            <label htmlFor="filtro-modalidade">Modalidade</label>
            <select
              id="filtro-modalidade"
              value={filtros.modalidade}
              onChange={e => aoAlterarFiltros({ ...filtros, modalidade: e.target.value })}
            >
              <option value="">Todas</option>
              {Object.entries(modalidades).map(([valor, nome]) => (
                <option key={valor} value={valor}>{nome}</option>
              ))}
            </select>
          </div>
          {temFiltros && (
            <button type="button" className="botao-limpar" onClick={limparFiltros}>
              Limpar filtros
            </button>
          )}
        </div>

        {avisoCatalogo && <p className="aviso" role="status">{avisoCatalogo}</p>}
        {erroCatalogo && <p className="aviso erro" role="alert">{erroCatalogo}</p>}

        {carregando && itens.length === 0 ? (
          <p className="aviso" role="status">Carregando turmas…</p>
        ) : itens.length > 0 ? (
          <>
            <div className="grade-ofertas">
              {itens.map(item => (
                <CartaoTurma
                  key={item.id}
                  item={item}
                  usuario={usuario}
                  ocupadoId={ocupadoId}
                  aoInscrever={aoInscrever}
                  aoNavegar={aoNavegar}
                />
              ))}
            </div>
            {itens.length < total && (
              <div className="paginacao-lote">
                <p>
                  Exibindo {numeroCurto(itens.length)} de {numeroCurto(total)} turmas
                </p>
                <button type="button" disabled={carregando} onClick={aoCarregarMais}>
                  {carregando ? 'Carregando…' : 'Mostrar mais turmas'}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="estado-vazio">
            <p>Nenhuma turma corresponde aos filtros selecionados.</p>
            {temFiltros && (
              <button type="button" className="botao-limpar" onClick={limparFiltros}>
                Limpar filtros
              </button>
            )}
          </div>
        )}
      </section>

      <section className="limite chamada-ods" aria-labelledby="titulo-ods">
        <div className="chamada-ods-texto">
          <h2 id="titulo-ods">Sua organização oferece cursos gratuitos?</h2>
          <p>
            {evitarViuva(
              'Alinhada ao ODS 4 — Educação de Qualidade, a Ponte aproxima coletivos, ONGs e centros comunitários de pessoas adultas que buscam formação gratuita. Publique suas ofertas e acompanhe os inscritos em um único lugar.'
            )}
          </p>
        </div>
        {acaoChamadaOds.ancora ? (
          <a className="botao" href={acaoChamadaOds.destino}>
            {acaoChamadaOds.rotulo}
          </a>
        ) : (
          <a
            className="botao primario"
            href={acaoChamadaOds.destino}
            onClick={e => {
              e.preventDefault();
              aoNavegar(acaoChamadaOds.destino);
            }}
          >
            {acaoChamadaOds.rotulo}
          </a>
        )}
      </section>
    </>
  );
}

export function DetalheTurma({
  turmaId,
  itemFixture,
  usuario,
  ocupadoId,
  podeVoltar,
  aoInscrever,
  aoNavegar,
  aoVoltar,
}) {
  const [item, setItem] = useState(itemFixture ?? null);
  const [carregando, setCarregando] = useState(!itemFixture);
  const [erro, setErro] = useState('');
  const [naoEncontrada, setNaoEncontrada] = useState(false);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (itemFixture) {
      setItem(itemFixture);
      setNaoEncontrada(false);
      setCarregando(false);
      return;
    }
    let ativo = true;
    setCarregando(true);
    setErro('');
    setNaoEncontrada(false);
    api(`catalogo/${turmaId}`)
      .then(dados => {
        if (ativo) setItem(dados);
      })
      .catch(falha => {
        if (!ativo) return;
        if (falha.status === 404) {
          setNaoEncontrada(true);
          document.title = 'Página não encontrada — Ponte de Aprendizagem';
        } else {
          setErro(falha.message);
        }
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => { ativo = false; };
  }, [turmaId, itemFixture]);

  async function inscreverNoDetalhe(id) {
    const resultado = await aoInscrever(id);
    if (resultado) {
      setItem(atual => atual && ({
        ...atual,
        inscrito: true,
        inscricaoId: resultado.id,
        vagasDisponiveis: resultado.vagasDisponiveis,
        status: resultado.vagasDisponiveis === 0 ? 'LOTADA' : atual.status,
      }));
    }
  }

  async function copiarLink() {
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
        <button type="button" onClick={copiarLink}>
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
              ocupadoId={ocupadoId}
              aoInscrever={inscreverNoDetalhe}
              aoNavegar={aoNavegar}
            />
            {item.inscrito && (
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
      </article>
    </section>
  );
}
