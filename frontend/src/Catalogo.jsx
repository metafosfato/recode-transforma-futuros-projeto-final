import { useState } from 'react';

export const modalidades = {
  ONLINE: 'Online', PRESENCIAL: 'Presencial', HIBRIDA: 'Híbrida',
};

const formatoData = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: 'UTC' });
export function dataCurta(data) {
  return formatoData.format(new Date(`${data}T00:00:00Z`));
}

function CartaoTurma({ turma, formacao, organizacao }) {
  return (
    <article className="cartao">
      <div className="cartao-cabecalho"><span>{formacao.area}</span><span>{modalidades[turma.modalidade]}</span></div>
      <h3>{formacao.titulo}</h3>
      <p>{formacao.descricao}</p>
      <dl>
        <div><dt>Início</dt><dd><time dateTime={turma.inicio}>{dataCurta(turma.inicio)}</time></dd></div>
        <div><dt>Carga horária</dt><dd>{formacao.cargaHoraria} h</dd></div>
        <div><dt>Vagas</dt><dd>{turma.vagas}</dd></div>
      </dl>
      <div className="cartao-rodape"><strong>{organizacao.nome}</strong><span>{organizacao.cidade}</span></div>
    </article>
  );
}

export function Catalogo({ dados }) {
  const [busca, setBusca] = useState('');
  const [modalidade, setModalidade] = useState('');
  const simplificar = texto => texto.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '');
  const termo = simplificar(busca.trim());
  const formacoes = new Map(dados.formacoes.map(item => [item.id, item]));
  const organizacoes = new Map(dados.organizacoes.map(item => [item.id, item]));
  const hoje = new Date().toLocaleDateString('sv-SE');
  const turmas = dados.turmas.flatMap(turma => {
    const formacao = formacoes.get(turma.formacaoId);
    const organizacao = formacao && organizacoes.get(formacao.organizacaoId);
    if (!formacao || !organizacao || turma.inicio < hoje || (modalidade && turma.modalidade !== modalidade)) return [];
    const texto = simplificar(`${formacao.titulo} ${formacao.area} ${organizacao.cidade}`);
    if (!texto.includes(termo)) return [];
    return [{ turma, formacao, organizacao }];
  }).sort((a, b) => a.turma.inicio.localeCompare(b.turma.inicio));

  return (
    <>
      <section className="limite destaque" aria-labelledby="titulo-principal">
        <div className="destaque-texto">
          <p className="rotulo">Formações gratuitas para maiores de 18 anos</p>
          <h1 id="titulo-principal">Aprender abre caminhos.</h1>
          <p>Encontre turmas de tecnologia, carreira e empreendedorismo oferecidas por organizações da sua região.</p>
          <a className="botao primario" href="#ofertas">Explorar turmas <span aria-hidden="true">↓</span></a>
        </div>
        <img className="destaque-foto" src="/aula.jpg" alt="Pessoas adultas aprendendo a usar computadores em uma sala de aula" width="1300" height="867" />
      </section>
      <section className="limite ofertas" id="ofertas" aria-labelledby="titulo-ofertas">
        <div className="secao-cabecalho">
          <h2 id="titulo-ofertas">Próximas turmas</h2>
          <p aria-live="polite">{turmas.length} {turmas.length === 1 ? 'turma encontrada' : 'turmas encontradas'}</p>
        </div>
        <div className="filtros">
          <label>Buscar formação<input type="search" placeholder="Título, área ou cidade" value={busca} onChange={e => setBusca(e.target.value)} /></label>
          <label>Modalidade<select value={modalidade} onChange={e => setModalidade(e.target.value)}>
            <option value="">Todas</option>
            {Object.entries(modalidades).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
          </select></label>
        </div>
        {turmas.length > 0 ? <div className="grade-ofertas">
          {turmas.map(item => <CartaoTurma key={item.turma.id} {...item} />)}
        </div> : <p className="estado-vazio">Nenhuma turma corresponde aos filtros.</p>}
      </section>
    </>
  );
}
