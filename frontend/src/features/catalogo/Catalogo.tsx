import { useRef, useState } from 'react';
import {
  dataCurta,
  evitarViuva,
  grafemas,
  modalidades,
  numeroCurto,
  resumirTexto,
} from '../../shared/formatadores/texto';
import type { FiltrosCatalogo, ItemCatalogo, ResultadoInscricao, SolicitarInscricao } from './catalogo.types';
import type { Modalidade } from '../../shared/types/ofertas';
import type { UsuarioAutenticado } from '../../shared/types/sessao';
import { AcaoInscricao } from './AcaoInscricao';
import { AvisoInscricao } from './AvisoInscricao';

interface CartaoTurmaProps {
  item: ItemCatalogo;
  usuario: UsuarioAutenticado | null;
  ocupado: boolean;
  aoInscrever: SolicitarInscricao;
  aoNavegar: (destino: string) => void;
}

function CartaoTurma({ item, usuario, ocupado, aoInscrever, aoNavegar }: CartaoTurmaProps) {
  const [expandida, setExpandida] = useState(false);
  const longa = grafemas(item.descricao).length > 160;
  const textoVisivel = evitarViuva(
    longa && !expandida ? resumirTexto(item.descricao) : item.descricao,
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
            ocupado={ocupado}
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

export interface CatalogoProps {
  itens: ItemCatalogo[];
  areas: string[];
  total: number;
  totalGeral?: number;
  carregando: boolean;
  carregandoMais?: boolean;
  filtroPendenteDiferente?: boolean;
  usuario: UsuarioAutenticado | null;
  filtros: FiltrosCatalogo;
  turmasOcupadas: ReadonlySet<number>;
  resultadoInscricao: ResultadoInscricao | null;
  erroCatalogo: string;
  aoAlterarFiltros: (proximos: FiltrosCatalogo, imediato?: boolean) => void;
  aoCarregarMais: () => void;
  aoInscrever: SolicitarInscricao;
  aoNavegar: (destino: string) => void;
}

export function Catalogo({
  itens,
  areas,
  total,
  totalGeral = 0,
  carregando,
  carregandoMais = false,
  filtroPendenteDiferente = false,
  usuario,
  filtros,
  turmasOcupadas,
  resultadoInscricao,
  erroCatalogo,
  aoAlterarFiltros,
  aoCarregarMais,
  aoInscrever,
  aoNavegar,
}: CatalogoProps) {
  const buscaRef = useRef<HTMLInputElement>(null);
  const temFiltros = Boolean(filtros.q.trim() || filtros.area || filtros.modalidade);
  const consultando = carregando || filtroPendenteDiferente;
  const semResultados = !consultando && !erroCatalogo && itens.length === 0;
  const paginacaoBloqueada = consultando || carregandoMais;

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

  function limparFiltros(): void {
    aoAlterarFiltros({ q: '', area: '', modalidade: '' }, true);
    buscaRef.current?.focus();
  }

  return (
    <>
      <section className="limite destaque" aria-labelledby="titulo-principal">
        <div className="destaque-texto">
          <h1 id="titulo-principal">Aprender abre caminhos.</h1>
          <p>
            {evitarViuva(
              'Formações gratuitas para adultos (18+) em tecnologia, carreira e empreendedorismo, oferecidas por organizações da sua região.',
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
            {!consultando && !erroCatalogo && `${numeroCurto(total)} ${total === 1 ? 'turma encontrada' : 'turmas encontradas'}`}
          </p>
        </div>

        <div className="filtros">
          <div className="campo-filtro">
            <label htmlFor="filtro-busca">Buscar formação</label>
            <input
              ref={buscaRef}
              id="filtro-busca"
              type="search"
              enterKeyHint="search"
              placeholder="Título, área ou cidade"
              value={filtros.q}
              onChange={e => aoAlterarFiltros({ ...filtros, q: e.target.value }, false)}
            />
          </div>
          <div className="campo-filtro">
            <label htmlFor="filtro-area">Área</label>
            <select
              id="filtro-area"
              value={filtros.area}
              onChange={e => aoAlterarFiltros({ ...filtros, area: e.target.value }, true)}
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
              onChange={e => aoAlterarFiltros({ ...filtros, modalidade: e.target.value as Modalidade | '' }, true)}
            >
              <option value="">Todas</option>
              {Object.entries(modalidades).map(([valor, nome]) => (
                <option key={valor} value={valor}>{nome}</option>
              ))}
            </select>
          </div>
          {temFiltros && !semResultados && (
            <button type="button" className="botao-limpar" onClick={limparFiltros}>
              Limpar filtros
            </button>
          )}
        </div>

        <AvisoInscricao resultado={resultadoInscricao} aoNavegar={aoNavegar} />
        {erroCatalogo && <p className="aviso erro" role="alert">{erroCatalogo}</p>}

        {consultando && itens.length === 0 ? (
          <p className="aviso" role="status">Carregando turmas…</p>
        ) : itens.length > 0 ? (
          <>
            <div className="grade-ofertas">
              {itens.map(item => (
                <CartaoTurma
                  key={item.id}
                  item={item}
                  usuario={usuario}
                  ocupado={turmasOcupadas.has(item.id)}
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
                <button type="button" disabled={paginacaoBloqueada} onClick={aoCarregarMais}>
                  {carregandoMais ? 'Carregando…' : 'Mostrar mais turmas'}
                </button>
              </div>
            )}
          </>
        ) : semResultados && (
          <div className="estado-vazio">
            <p>
              {temFiltros
                ? 'Nenhuma turma corresponde aos filtros selecionados.'
                : 'Nenhuma turma disponível no momento.'}
            </p>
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
              'Alinhada ao ODS 4 — Educação de Qualidade, a Ponte aproxima coletivos, ONGs e centros comunitários de pessoas adultas que buscam formação gratuita. Publique suas ofertas e acompanhe os inscritos em um único lugar.',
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
