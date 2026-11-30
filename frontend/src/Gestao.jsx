import { useState } from 'react';
import { dataCurta, modalidades } from './Catalogo';

const recursos = {
  organizacoes: {
    plural: 'Organizações', singular: 'Organização', novo: 'Nova organização', nome: 'nome',
    campos: [
      { id: 'nome', rotulo: 'Nome', maxLength: 120 },
      { id: 'cidade', rotulo: 'Cidade', maxLength: 120 },
      { id: 'email', rotulo: 'E-mail institucional', type: 'email', maxLength: 180 },
    ],
  },
  formacoes: {
    plural: 'Formações', singular: 'Formação', novo: 'Nova formação', nome: 'titulo',
    campos: [
      { id: 'titulo', rotulo: 'Título', maxLength: 150 },
      { id: 'organizacaoId', rotulo: 'Organização', fonte: 'organizacoes', texto: 'nome' },
      { id: 'area', rotulo: 'Área', maxLength: 80 },
      { id: 'cargaHoraria', rotulo: 'Carga horária em horas', type: 'number', min: 1, max: 1000 },
      { id: 'descricao', rotulo: 'Descrição', type: 'textarea', maxLength: 600 },
    ],
  },
  turmas: {
    plural: 'Turmas', singular: 'Turma', novo: 'Nova turma', nome: 'inicio',
    campos: [
      { id: 'formacaoId', rotulo: 'Formação', fonte: 'formacoes', texto: 'titulo' },
      { id: 'inicio', rotulo: 'Início', type: 'date' },
      { id: 'modalidade', rotulo: 'Modalidade', opcoes: Object.entries(modalidades) },
      { id: 'vagas', rotulo: 'Vagas', type: 'number', min: 1, max: 500 },
    ],
  },
};

function Campo({ campo, atual, dados }) {
  const { id, rotulo, fonte, texto, opcoes, type = 'text', ...limites } = campo;
  const prop = { id: `campo-${id}`, name: id, required: true, defaultValue: atual[id] ?? '' };
  const itens = fonte ? dados[fonte].map(item => [item.id, item[texto]]) : opcoes;
  let controle;
  if (itens) {
    controle = <select {...prop}>
      <option value="">Selecione</option>
      {itens.map(([value, nome]) => <option key={value} value={value}>{nome}</option>)}
    </select>;
  } else if (type === 'textarea') {
    controle = <textarea {...prop} {...limites} rows={4} />;
  } else {
    controle = <input {...prop} {...limites} type={type} />;
  }
  return <label htmlFor={prop.id}>{rotulo}{controle}</label>;
}

function Editor({ recurso, atual, dados, ocupado, onSave, onCancel }) {
  function enviar(event) {
    event.preventDefault();
    const valores = new FormData(event.currentTarget);
    const item = Object.fromEntries(recurso.campos.map(campo => {
      const valor = valores.get(campo.id).trim();
      return [campo.id, campo.fonte || campo.type === 'number' ? Number(valor) : valor];
    }));
    void onSave(item, atual.id);
  }

  return (
    <form className="editor" onSubmit={enviar} aria-labelledby="titulo-editor">
      <h2 id="titulo-editor">{atual.id ? `Editar ${recurso.singular.toLocaleLowerCase('pt-BR')}` : recurso.novo}</h2>
      <fieldset disabled={ocupado}>
        {recurso.campos.map(campo => <Campo key={campo.id} campo={campo} atual={atual} dados={dados} />)}
        <div className="botoes">
          <button type="submit" className="primario">{ocupado ? 'Salvando…' : 'Salvar'}</button>
          <button type="button" onClick={onCancel}>Cancelar edição</button>
        </div>
      </fieldset>
    </form>
  );
}

function rotuloCampo(campo, linha, dados) {
  const valor = linha[campo.id];
  if (campo.fonte) return dados[campo.fonte].find(item => item.id === valor)?.[campo.texto] ?? '—';
  if (campo.type === 'date') return dataCurta(valor);
  if (campo.opcoes) return modalidades[valor];
  return valor;
}

export function Gestao({ dados, salvar, excluir }) {
  const [tipo, setTipo] = useState('organizacoes');
  const [edicao, setEdicao] = useState(null);
  const [exclusao, setExclusao] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  const recurso = recursos[tipo];
  const faltando = recurso.campos.find(campo => campo.fonte && dados[campo.fonte].length === 0);

  function limparAvisos() {
    setMensagem('');
    setErro('');
  }

  async function editarOuCriar(item, id) {
    limparAvisos();
    setOcupado(true);
    try {
      await salvar(tipo, item, id);
      setEdicao(null);
      setMensagem(id ? 'Alterações salvas.' : 'Registro criado.');
    } catch (falha) {
      setErro(falha.message);
    } finally {
      setOcupado(false);
    }
  }

  async function confirmarExclusao() {
    limparAvisos();
    setOcupado(true);
    try {
      await excluir(tipo, exclusao.id);
      setExclusao(null);
      setMensagem('Registro excluído.');
    } catch (falha) {
      setExclusao(null);
      setErro(falha.message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="limite gestao" aria-labelledby="titulo-gestao">
      <div className="gestao-intro">
        <h1 id="titulo-gestao">Gerenciar ofertas</h1>
        <p>Cadastre uma organização, vincule a formação e programe as turmas.</p>
      </div>
      <div className="navegar-recursos" aria-label="Tipos de registro">
        {Object.entries(recursos).map(([chave, config]) => (
          <button key={chave} type="button" aria-pressed={tipo === chave} disabled={ocupado} onClick={() => {
            setTipo(chave); setEdicao(null); setExclusao(null); limparAvisos();
          }}>{config.plural} <span>{dados[chave].length}</span></button>
        ))}
      </div>
      <div className="secao-cabecalho">
        <h2>{recurso.plural}</h2>
        <button type="button" className="primario" disabled={ocupado || Boolean(faltando)} onClick={() => {
          limparAvisos(); setExclusao(null); setEdicao({});
        }}>{recurso.novo}</button>
      </div>
      {faltando && <p>Cadastre uma {faltando.rotulo.toLocaleLowerCase('pt-BR')} para continuar.</p>}
      {mensagem && <p className="aviso" role="status">{mensagem}</p>}
      {erro && <p className="aviso erro" role="alert">{erro}</p>}
      {edicao && <Editor key={`${tipo}-${edicao.id ?? 'novo'}`} recurso={recurso} atual={edicao} dados={dados}
        ocupado={ocupado} onSave={editarOuCriar} onCancel={() => { setEdicao(null); limparAvisos(); }} />}
      {exclusao && <div className="confirmacao" role="group" aria-label="Confirmar exclusão">
        <p>Excluir <strong>{rotuloCampo(recurso.campos.find(c => c.id === recurso.nome), exclusao, dados)}</strong>?</p>
        <div className="botoes">
          <button type="button" disabled={ocupado} onClick={() => setExclusao(null)}>Cancelar exclusão</button>
          <button type="button" disabled={ocupado} className="perigo" onClick={confirmarExclusao}>Confirmar exclusão</button>
        </div>
      </div>}
      {dados[tipo].length === 0 ? <p className="estado-vazio">Nenhum registro cadastrado.</p> : (
        <div className="tabela" tabIndex={0} role="region" aria-label={`Registros de ${recurso.plural.toLocaleLowerCase('pt-BR')}`}>
          <table>
            <thead><tr>
              {recurso.campos.filter(campo => campo.type !== 'textarea').map(campo => <th key={campo.id} scope="col">{campo.rotulo}</th>)}
              <th scope="col">Ações</th>
            </tr></thead>
            <tbody>{dados[tipo].map(linha => <tr key={linha.id}>
              {recurso.campos.filter(campo => campo.type !== 'textarea').map(campo => <td key={campo.id}>{rotuloCampo(campo, linha, dados)}</td>)}
              <td className="botoes acoes">
                <button type="button" disabled={ocupado} onClick={() => {
                  limparAvisos(); setExclusao(null); setEdicao(linha);
                }}>Editar</button>
                <button type="button" disabled={ocupado} onClick={() => {
                  limparAvisos(); setEdicao(null); setExclusao(linha);
                }}>Excluir</button>
              </td>
            </tr>)}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}
