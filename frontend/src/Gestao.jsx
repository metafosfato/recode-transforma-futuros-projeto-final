import { useEffect, useMemo, useRef, useState } from 'react';
import { dataCurta, hojeSaoPaulo, modalidades, numeroCurto } from './Catalogo';

const TAMANHO_LOTE_TABELA = 25;

const statusOrganizacaoRotulos = {
  APROVADA: 'Aprovada',
  PENDENTE: 'Pendente',
  SUSPENSA: 'Suspensa',
};

const statusTurmaRotulos = {
  ABERTA: 'Aberta',
  LOTADA: 'Lotada',
  CANCELADA: 'Cancelada',
};

const recursos = {
  organizacoes: {
    plural: 'Organizações',
    singular: 'Organização',
    novo: 'Nova organização',
    nome: 'nome',
    campos: [
      { id: 'nome', rotulo: 'Nome', maxLength: 120 },
      { id: 'cidade', rotulo: 'Cidade', maxLength: 120 },
      { id: 'email', rotulo: 'E-mail institucional', type: 'email', maxLength: 180 },
      { id: 'telefone', rotulo: 'Telefone / WhatsApp (opcional)', maxLength: 30, required: false },
      { id: 'status', rotulo: 'Situação', opcoes: Object.entries(statusOrganizacaoRotulos), apenasLeituraOrg: true },
    ],
  },
  formacoes: {
    plural: 'Formações',
    singular: 'Formação',
    novo: 'Nova formação',
    nome: 'titulo',
    campos: [
      { id: 'titulo', rotulo: 'Título', maxLength: 150 },
      { id: 'organizacaoId', rotulo: 'Organização', fonte: 'organizacoes', texto: 'nome' },
      { id: 'area', rotulo: 'Área', maxLength: 80 },
      { id: 'cargaHoraria', rotulo: 'Carga horária em horas', type: 'number', min: 1, max: 1000 },
      { id: 'descricao', rotulo: 'Descrição', type: 'textarea', maxLength: 600 },
    ],
  },
  turmas: {
    plural: 'Turmas',
    singular: 'Turma',
    novo: 'Nova turma',
    nome: 'inicio',
    campos: [
      { id: 'formacaoId', rotulo: 'Formação', fonte: 'formacoes', texto: 'titulo' },
      { id: 'inicio', rotulo: 'Início', type: 'date' },
      { id: 'horario', rotulo: 'Dias e horário', maxLength: 100, placeholder: 'Ex.: Terças e quintas, 19h às 21h' },
      { id: 'modalidade', rotulo: 'Modalidade', opcoes: Object.entries(modalidades) },
      { id: 'localAula', rotulo: 'Local da aula', maxLength: 200, required: false },
      { id: 'vagas', rotulo: 'Vagas', type: 'number', min: 1, max: 500 },
      { id: 'status', rotulo: 'Situação', opcoes: Object.entries(statusTurmaRotulos), required: false },
    ],
  },
};

const simplificar = texto => String(texto ?? '').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '');
const padraoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function obterTitulosRepetidos(formacoes) {
  const contagem = new Map();
  for (const item of formacoes) {
    contagem.set(item.titulo, (contagem.get(item.titulo) ?? 0) + 1);
  }
  return new Set([...contagem.entries()].filter(([, qtd]) => qtd > 1).map(([titulo]) => titulo));
}

function rotuloFormacaoComOrg(formacaoId, dados, repetidos) {
  const formacao = dados.formacoes.find(item => item.id === formacaoId);
  if (!formacao) return '—';
  if (!repetidos.has(formacao.titulo)) return formacao.titulo;
  const org = dados.organizacoes.find(item => item.id === formacao.organizacaoId);
  return org ? `${formacao.titulo} — ${org.nome}` : formacao.titulo;
}

function rotuloCampo(campo, linha, dados, repetidos) {
  const valor = linha[campo.id];
  if (campo.id === 'formacaoId') return rotuloFormacaoComOrg(valor, dados, repetidos);
  if (campo.fonte) return dados[campo.fonte].find(item => item.id === valor)?.[campo.texto] ?? '—';
  if (campo.type === 'date') return dataCurta(valor);
  if (campo.type === 'number') return numeroCurto(valor);
  if (campo.id === 'status' && statusOrganizacaoRotulos[valor]) return statusOrganizacaoRotulos[valor];
  if (campo.id === 'status' && statusTurmaRotulos[valor]) return statusTurmaRotulos[valor];
  if (campo.opcoes) return modalidades[valor] ?? valor;
  if (!valor && campo.required === false) return '—';
  return valor;
}

function descricaoRegistro(tipo, linha, dados, repetidos) {
  if (tipo === 'organizacoes') return linha.nome;
  if (tipo === 'formacoes') return linha.titulo;
  const tituloFormacao = rotuloFormacaoComOrg(linha.formacaoId, dados, repetidos);
  return `${tituloFormacao} (${dataCurta(linha.inicio)}, ${modalidades[linha.modalidade] ?? linha.modalidade})`;
}

function validarCampo(campo, bruto, valoresFormulario) {
  const valor = String(bruto ?? '').trim();
  const obrigatorio = campo.required !== false;

  if (campo.id === 'localAula') {
    const modalidade = String(valoresFormulario.get('modalidade') ?? '');
    if ((modalidade === 'PRESENCIAL' || modalidade === 'HIBRIDA') && !valor) {
      return 'Informe o local da aula para turmas presenciais ou híbridas.';
    }
  }

  if (!valor) {
    return obrigatorio ? `Informe ${campo.rotulo.toLocaleLowerCase('pt-BR')}.` : '';
  }
  if (campo.maxLength && valor.length > campo.maxLength) {
    return `${campo.rotulo} deve ter no máximo ${campo.maxLength} caracteres.`;
  }
  if (campo.type === 'email' && !padraoEmail.test(valor)) {
    return 'Informe um e-mail institucional válido.';
  }
  if (campo.type === 'number') {
    const numero = Number(valor);
    if (!Number.isFinite(numero) || !Number.isInteger(numero)) {
      return `${campo.rotulo} deve ser um número inteiro.`;
    }
    if (numero < campo.min || numero > campo.max) {
      return `${campo.rotulo} deve ficar entre ${campo.min} e ${campo.max}.`;
    }
  }
  if (campo.type === 'date' && (!/^\d{4}-\d{2}-\d{2}$/.test(valor) || Number.isNaN(Date.parse(`${valor}T00:00:00Z`)))) {
    return 'Informe uma data válida.';
  }
  if (campo.fonte && (!Number.isInteger(Number(valor)) || Number(valor) <= 0)) {
    return `Selecione ${campo.rotulo.toLocaleLowerCase('pt-BR')}.`;
  }
  return '';
}

function Campo({
  campo,
  atual,
  dados,
  erro,
  inicioValor,
  modalidadeValor,
  usuario,
  onInicioChange,
  onModalidadeChange,
  onLimparErro,
}) {
  const { id, rotulo, fonte, texto, opcoes, type = 'text', required = true, apenasLeituraOrg, ...limites } = campo;
  const inputId = `campo-${id}`;
  const erroId = `erro-${id}`;
  const hoje = hojeSaoPaulo();
  const inicioPassado = id === 'inicio' && Boolean(inicioValor) && inicioValor < hoje;
  const precisaLocal = id === 'localAula' && (modalidadeValor === 'PRESENCIAL' || modalidadeValor === 'HIBRIDA');

  if (apenasLeituraOrg && usuario?.papel !== 'ADMIN') {
    return null;
  }

  const valorPadrao = id === 'organizacaoId' && usuario?.papel === 'ORGANIZACAO'
    ? usuario.organizacaoId
    : id === 'status' && !atual.id
      ? (opcoes?.[0]?.[0] ?? '')
      : (atual[id] ?? '');

  const descritores = [
    ...(id === 'inicio' ? ['dica-inicio'] : []),
    ...(id === 'localAula' ? ['dica-localAula'] : []),
    ...(erro ? [erroId] : []),
  ].join(' ') || undefined;

  const prop = {
    id: inputId,
    name: id,
    required: required || precisaLocal,
    defaultValue: valorPadrao,
    'aria-invalid': erro ? true : undefined,
    'aria-describedby': descritores,
    onChange: event => {
      onLimparErro(id);
      if (id === 'inicio') onInicioChange(event.target.value);
      if (id === 'modalidade') onModalidadeChange(event.target.value);
    },
  };

  let itens = opcoes;
  if (fonte) {
    itens = dados[fonte].map(item => {
      if (id === 'formacaoId') {
        const org = dados.organizacoes.find(o => o.id === item.organizacaoId);
        return [item.id, org ? `${item.titulo} — ${org.nome}` : item.titulo];
      }
      return [item.id, item[texto]];
    });
  }

  let controle;
  if (itens) {
    const travarOrg = id === 'organizacaoId' && usuario?.papel === 'ORGANIZACAO';
    controle = (
      <select {...prop} disabled={travarOrg}>
        <option value="">Selecione</option>
        {itens.map(([value, nome]) => <option key={value} value={value}>{nome}</option>)}
      </select>
    );
  } else if (type === 'textarea') {
    controle = <textarea {...prop} {...limites} rows={4} />;
  } else {
    controle = (
      <input
        {...prop}
        {...limites}
        type={type}
        inputMode={type === 'number' ? 'numeric' : undefined}
        autoCapitalize={type === 'email' ? 'none' : undefined}
        autoCorrect={type === 'email' ? 'off' : undefined}
      />
    );
  }

  return (
    <div className="campo-formulario">
      <label htmlFor={inputId}>{rotulo}</label>
      {controle}
      {id === 'inicio' && (
        <span id="dica-inicio" className={inicioPassado ? 'dica-campo alerta' : 'dica-campo'} aria-live="polite">
          {inicioPassado
            ? 'Datas anteriores a hoje ficam salvas na gestão, mas não aparecem nas próximas turmas do catálogo.'
            : 'Turmas com início a partir de hoje aparecem no catálogo público.'}
        </span>
      )}
      {id === 'localAula' && (
        <span id="dica-localAula" className="dica-campo">
          {precisaLocal
            ? 'Obrigatório para turmas presenciais ou híbridas.'
            : 'Opcional para turmas online (ou informe o link/plataforma).'}
        </span>
      )}
      {erro && <span id={erroId} className="erro-campo">{erro}</span>}
    </div>
  );
}

function Editor({ tipo, recurso, atual, dados, usuario, ocupado, errosServidor, onSave, onCancel }) {
  const formRef = useRef(null);
  const [errosCampo, setErrosCampo] = useState({});
  const [inicioValor, setInicioValor] = useState(atual.inicio ?? '');
  const [modalidadeValor, setModalidadeValor] = useState(atual.modalidade ?? '');

  useEffect(() => {
    const primeiro = formRef.current?.querySelector('input:not([disabled]), select:not([disabled]), textarea:not([disabled])');
    primeiro?.focus();
  }, []);

  useEffect(() => {
    if (!errosServidor || Object.keys(errosServidor).length === 0) return;
    setErrosCampo(errosServidor);
    const primeiroInvalido = recurso.campos.find(campo => errosServidor[campo.id]);
    if (primeiroInvalido) {
      formRef.current?.querySelector(`#campo-${primeiroInvalido.id}`)?.focus();
    }
  }, [errosServidor, recurso]);

  function limparErro(campoId) {
    setErrosCampo(anterior => {
      if (!anterior[campoId]) return anterior;
      const proximo = { ...anterior };
      delete proximo[campoId];
      return proximo;
    });
  }

  function aoPressionarTecla(event) {
    if (event.key === 'Escape' && !ocupado) {
      event.preventDefault();
      onCancel();
    }
  }

  function enviar(event) {
    event.preventDefault();
    const valores = new FormData(event.currentTarget);
    if (tipo === 'formacoes' && usuario?.papel === 'ORGANIZACAO' && usuario.organizacaoId) {
      valores.set('organizacaoId', String(usuario.organizacaoId));
    }

    const novosErros = {};
    for (const campo of recurso.campos) {
      if (campo.apenasLeituraOrg && usuario?.papel !== 'ADMIN') continue;
      const erro = validarCampo(campo, valores.get(campo.id), valores);
      if (erro) novosErros[campo.id] = erro;
    }

    if (Object.keys(novosErros).length > 0) {
      setErrosCampo(novosErros);
      const primeiroInvalido = recurso.campos.find(campo => novosErros[campo.id]);
      if (primeiroInvalido) {
        formRef.current?.querySelector(`#campo-${primeiroInvalido.id}`)?.focus();
      }
      return;
    }

    const item = {};
    for (const campo of recurso.campos) {
      if (campo.apenasLeituraOrg && usuario?.papel !== 'ADMIN') continue;
      const bruto = String(valores.get(campo.id) ?? '').trim();
      if (!bruto && campo.required === false) {
        item[campo.id] = null;
      } else {
        item[campo.id] = campo.fonte || campo.type === 'number' ? Number(bruto) : bruto;
      }
    }
    void onSave(item, atual.id);
  }

  return (
    <form
      ref={formRef}
      className="editor"
      onSubmit={enviar}
      onKeyDown={aoPressionarTecla}
      aria-labelledby="titulo-editor"
      aria-busy={ocupado}
      noValidate
    >
      <h2 id="titulo-editor">{atual.id ? `Editar ${recurso.singular.toLocaleLowerCase('pt-BR')}` : recurso.novo}</h2>
      <fieldset disabled={ocupado}>
        {recurso.campos.map(campo => (
          <Campo
            key={campo.id}
            campo={campo}
            atual={atual}
            dados={dados}
            erro={errosCampo[campo.id]}
            inicioValor={inicioValor}
            modalidadeValor={modalidadeValor}
            usuario={usuario}
            onInicioChange={setInicioValor}
            onModalidadeChange={setModalidadeValor}
            onLimparErro={limparErro}
          />
        ))}
        <div className="botoes">
          <button type="submit" className="primario">{ocupado ? 'Salvando…' : 'Salvar'}</button>
          <button type="button" onClick={onCancel}>Cancelar edição</button>
        </div>
      </fieldset>
    </form>
  );
}

export function Gestao({
  dados,
  usuario,
  salvar,
  excluir,
  alterarStatusOrganizacao,
  carregarInscritos,
}) {
  const [tipo, setTipo] = useState('organizacoes');
  const [busca, setBusca] = useState('');
  const [limiteTabela, setLimiteTabela] = useState(TAMANHO_LOTE_TABELA);
  const [edicao, setEdicao] = useState(null);
  const [exclusao, setExclusao] = useState(null);
  const [painelInscritos, setPainelInscritos] = useState(null);
  const [errosServidor, setErrosServidor] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');

  const gatilhoRef = useRef(null);
  const statusRef = useRef(null);
  const cancelarExclusaoRef = useRef(null);
  const novoBotaoRef = useRef(null);
  const fecharInscritosRef = useRef(null);

  const ehAdmin = usuario?.papel === 'ADMIN';
  const recurso = recursos[tipo];
  const faltando = recurso.campos.find(campo => campo.fonte && dados[campo.fonte].length === 0);
  const repetidos = useMemo(() => obterTitulosRepetidos(dados.formacoes), [dados.formacoes]);
  const colunasVisiveis = useMemo(
    () => recurso.campos.filter(campo => campo.type !== 'textarea' && campo.id !== 'localAula'),
    [recurso]
  );

  const minhaOrg = !ehAdmin && dados.organizacoes.length > 0 ? dados.organizacoes[0] : null;
  const situacaoOrg = minhaOrg?.status ?? usuario?.organizacaoStatus;
  const somenteLeitura = !ehAdmin && situacaoOrg === 'SUSPENSA';

  useEffect(() => {
    if (somenteLeitura) {
      setEdicao(null);
      setExclusao(null);
      setPainelInscritos(null);
      setErrosServidor(null);
    }
  }, [somenteLeitura]);

  useEffect(() => {
    setLimiteTabela(TAMANHO_LOTE_TABELA);
  }, [tipo, busca, dados]);

  const registrosFiltrados = useMemo(() => {
    const termo = simplificar(busca.trim());
    if (!termo) return dados[tipo];
    return dados[tipo].filter(linha => {
      const textoColunas = colunasVisiveis.map(campo => rotuloCampo(campo, linha, dados, repetidos)).join(' ');
      const extra = `${linha.descricao ?? ''} ${linha.localAula ?? ''}`;
      return simplificar(`${textoColunas} ${extra}`).includes(termo);
    });
  }, [busca, colunasVisiveis, dados, tipo, repetidos]);

  const registrosVisiveis = useMemo(
    () => registrosFiltrados.slice(0, limiteTabela),
    [registrosFiltrados, limiteTabela]
  );

  useEffect(() => {
    if (exclusao) cancelarExclusaoRef.current?.focus();
  }, [exclusao]);

  useEffect(() => {
    if (painelInscritos) fecharInscritosRef.current?.focus();
  }, [painelInscritos]);

  useEffect(() => {
    if (mensagem) statusRef.current?.focus();
  }, [mensagem]);

  function limparAvisos() {
    setMensagem('');
    setErro('');
    setErrosServidor(null);
  }

  function restaurarFocoGatilho() {
    requestAnimationFrame(() => {
      if (gatilhoRef.current?.isConnected) {
        gatilhoRef.current.focus();
      } else {
        novoBotaoRef.current?.focus();
      }
      gatilhoRef.current = null;
    });
  }

  function abrirCadastroPai(fonte) {
    gatilhoRef.current = null;
    setTipo(fonte);
    setBusca('');
    setExclusao(null);
    setPainelInscritos(null);
    limparAvisos();
    setEdicao({});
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
      if (falha.campos) setErrosServidor(falha.campos);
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
      restaurarFocoGatilho();
    } finally {
      setOcupado(false);
    }
  }

  async function moderarOrganizacao(org, novoStatus) {
    limparAvisos();
    setOcupado(true);
    try {
      await alterarStatusOrganizacao(org.id, novoStatus);
      setMensagem(`Situação de "${org.nome}" atualizada para ${statusOrganizacaoRotulos[novoStatus]}.`);
    } catch (falha) {
      setErro(falha.message);
    } finally {
      setOcupado(false);
    }
  }

  async function abrirInscritos(turma, event) {
    gatilhoRef.current = event.currentTarget;
    limparAvisos();
    setEdicao(null);
    setExclusao(null);
    setOcupado(true);
    try {
      const lista = await carregarInscritos(turma.id);
      setPainelInscritos({
        turma,
        rotulo: descricaoRegistro('turmas', turma, dados, repetidos),
        lista,
      });
    } catch (falha) {
      setErro(falha.message);
    } finally {
      setOcupado(false);
    }
  }

  function cancelarExclusao() {
    setExclusao(null);
    restaurarFocoGatilho();
  }

  function cancelarEdicao() {
    setEdicao(null);
    limparAvisos();
    restaurarFocoGatilho();
  }

  function fecharInscritos() {
    setPainelInscritos(null);
    restaurarFocoGatilho();
  }

  return (
    <section className="limite gestao" aria-labelledby="titulo-gestao">
      <div className="gestao-intro">
        <h1 id="titulo-gestao">{ehAdmin ? 'Gerenciar ofertas' : 'Minha organização'}</h1>
        <p>
          {ehAdmin
            ? 'Aprove organizações, cadastre formações e programe as turmas do catálogo.'
            : 'Mantenha os dados da sua organização atualizados e publique formações e turmas.'}
        </p>
        <p className="gestao-ajuda">
          Siga a sequência 1 → 2 → 3: cada formação pertence a uma organização e cada turma pertence a uma formação.
          Apenas turmas com início a partir de hoje e organização aprovada aparecem no catálogo público.
        </p>
      </div>

      {!ehAdmin && (situacaoOrg === 'PENDENTE' || somenteLeitura) && (
        <p className="aviso" role="status">
          {situacaoOrg === 'PENDENTE'
            ? 'Sua organização está aguardando aprovação da coordenação. Você já pode cadastrar rascunhos de formações e turmas, mas eles só aparecem no catálogo público após aprovação.'
            : 'Sua organização está temporariamente suspensa. O painel está em modo somente leitura, sem alterações de cadastro nem acesso à lista de inscritos, e suas turmas não aparecem no catálogo público.'}
        </p>
      )}

      <div className="navegar-recursos" role="group" aria-label="Etapas de cadastro">
        {Object.entries(recursos).map(([chave, config], indice) => {
          const rotuloAba = !ehAdmin && chave === 'organizacoes' ? 'Minha organização' : config.plural;
          return (
            <button
              key={chave}
              type="button"
              aria-pressed={tipo === chave}
              disabled={ocupado}
              onClick={() => {
                setTipo(chave);
                setBusca('');
                setEdicao(null);
                setExclusao(null);
                setPainelInscritos(null);
                limparAvisos();
              }}
            >
              {indice + 1}. {rotuloAba} <span className="contador-aba">{numeroCurto(dados[chave].length)}</span>
            </button>
          );
        })}
      </div>

      <div className="secao-cabecalho">
        <h2>{!ehAdmin && tipo === 'organizacoes' ? 'Dados da organização' : recurso.plural}</h2>
        {!somenteLeitura && (ehAdmin || tipo !== 'organizacoes') && (
          <button
            ref={novoBotaoRef}
            type="button"
            className="primario"
            disabled={ocupado || Boolean(faltando)}
            aria-describedby={faltando ? 'aviso-prerequisito' : undefined}
            onClick={event => {
              gatilhoRef.current = event.currentTarget;
              limparAvisos();
              setExclusao(null);
              setPainelInscritos(null);
              setEdicao({});
            }}
          >
            {recurso.novo}
          </button>
        )}
      </div>

      {faltando && !somenteLeitura && (
        <div id="aviso-prerequisito" className="aviso-prerequisito">
          <p>Cadastre uma {faltando.rotulo.toLocaleLowerCase('pt-BR')} para continuar.</p>
          <button type="button" onClick={() => abrirCadastroPai(faltando.fonte)}>
            {faltando.fonte === 'organizacoes' ? 'Cadastrar organização agora' : 'Cadastrar formação agora'}
          </button>
        </div>
      )}

      {mensagem && (
        <p ref={statusRef} className="aviso" role="status" tabIndex={-1}>
          {mensagem}
        </p>
      )}
      {erro && <p className="aviso erro" role="alert">{erro}</p>}

      {edicao && (
        <Editor
          key={`${tipo}-${edicao.id ?? 'novo'}`}
          tipo={tipo}
          recurso={recurso}
          atual={edicao}
          dados={dados}
          usuario={usuario}
          ocupado={ocupado}
          errosServidor={errosServidor}
          onSave={editarOuCriar}
          onCancel={cancelarEdicao}
        />
      )}

      {exclusao && (
        <div
          className="confirmacao"
          role="region"
          aria-labelledby="titulo-confirmacao"
          onKeyDown={event => {
            if (event.key === 'Escape' && !ocupado) {
              event.preventDefault();
              cancelarExclusao();
            }
          }}
        >
          <p id="titulo-confirmacao">
            Excluir <strong>&ldquo;{descricaoRegistro(tipo, exclusao, dados, repetidos)}&rdquo;</strong>?
          </p>
          <div className="botoes">
            <button ref={cancelarExclusaoRef} type="button" disabled={ocupado} onClick={cancelarExclusao}>
              Cancelar exclusão
            </button>
            <button type="button" disabled={ocupado} className="perigo" onClick={confirmarExclusao}>
              Confirmar exclusão
            </button>
          </div>
        </div>
      )}

      {painelInscritos && (
        <div
          className="confirmacao painel-inscritos"
          role="region"
          aria-labelledby="titulo-painel-inscritos"
          onKeyDown={event => {
            if (event.key === 'Escape') {
              event.preventDefault();
              fecharInscritos();
            }
          }}
        >
          <div className="secao-cabecalho">
            <h2 id="titulo-painel-inscritos">Inscritos — {painelInscritos.rotulo}</h2>
            <button ref={fecharInscritosRef} type="button" onClick={fecharInscritos}>
              Fechar lista
            </button>
          </div>
          {painelInscritos.lista.length === 0 ? (
            <p className="estado-vazio">Nenhum aluno inscrito nesta turma até o momento.</p>
          ) : (
            <ul className="lista-inscritos">
              {painelInscritos.lista.map(inscrito => (
                <li key={inscrito.id}>
                  <div>
                    <strong>{inscrito.nome}</strong> — <span>{inscrito.email}</span>
                  </div>
                  <span className={inscrito.status === 'CONFIRMADA' ? 'selo-status ativa' : 'selo-status inativa'}>
                    {inscrito.status === 'CONFIRMADA' ? 'Confirmada' : 'Cancelada'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {dados[tipo].length > 1 && (
        <div className="barra-gestao">
          <label htmlFor="busca-gestao">Filtrar registros</label>
          <div className="busca-linha">
            <input
              id="busca-gestao"
              type="search"
              enterKeyHint="search"
              placeholder="Buscar na tabela atual"
              value={busca}
              onChange={event => setBusca(event.target.value)}
            />
            {busca && (
              <button type="button" onClick={() => setBusca('')}>
                Limpar busca
              </button>
            )}
          </div>
        </div>
      )}

      {dados[tipo].length === 0 ? (
        <p className="estado-vazio">Nenhum registro cadastrado.</p>
      ) : registrosFiltrados.length === 0 ? (
        <div className="estado-vazio">
          <p>Nenhum registro encontrado para &ldquo;{busca}&rdquo;.</p>
          <button type="button" onClick={() => setBusca('')}>Limpar busca</button>
        </div>
      ) : (
        <>
          <div className="tabela" tabIndex={0} role="region" aria-label={`Registros de ${recurso.plural.toLocaleLowerCase('pt-BR')}`}>
            <table>
              <thead>
                <tr>
                  {colunasVisiveis.map(campo => <th key={campo.id} scope="col">{campo.rotulo}</th>)}
                  {!somenteLeitura && <th scope="col">Ações</th>}
                </tr>
              </thead>
              <tbody>
                {registrosVisiveis.map(linha => {
                  const rotulo = descricaoRegistro(tipo, linha, dados, repetidos);
                  return (
                    <tr key={linha.id}>
                      {colunasVisiveis.map(campo => (
                        <td
                          key={campo.id}
                          data-rotulo={campo.rotulo}
                          className={campo.type === 'number' || campo.type === 'date' ? 'numerico' : undefined}
                        >
                          {rotuloCampo(campo, linha, dados, repetidos)}
                        </td>
                      ))}
                      {!somenteLeitura && (
                        <td className="botoes acoes" data-rotulo="Ações">
                          {ehAdmin && tipo === 'organizacoes' && linha.status !== 'APROVADA' && (
                            <button
                              type="button"
                              className="primario"
                              disabled={ocupado}
                              aria-label={`Aprovar ${rotulo}`}
                              onClick={() => moderarOrganizacao(linha, 'APROVADA')}
                            >
                              Aprovar
                            </button>
                          )}
                          {ehAdmin && tipo === 'organizacoes' && linha.status === 'APROVADA' && (
                            <button
                              type="button"
                              disabled={ocupado}
                              aria-label={`Suspender ${rotulo}`}
                              onClick={() => moderarOrganizacao(linha, 'SUSPENSA')}
                            >
                              Suspender
                            </button>
                          )}
                          {tipo === 'turmas' && (
                            <button
                              type="button"
                              disabled={ocupado}
                              aria-label={`Ver inscritos de ${rotulo}`}
                              onClick={event => abrirInscritos(linha, event)}
                            >
                              Inscritos
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={ocupado}
                            aria-label={`Editar ${rotulo}`}
                            onClick={event => {
                              gatilhoRef.current = event.currentTarget;
                              limparAvisos();
                              setExclusao(null);
                              setPainelInscritos(null);
                              setEdicao(linha);
                            }}
                          >
                            Editar
                          </button>
                          {(ehAdmin || tipo !== 'organizacoes') && (
                            <button
                              type="button"
                              disabled={ocupado}
                              aria-label={`Excluir ${rotulo}`}
                              onClick={event => {
                                gatilhoRef.current = event.currentTarget;
                                limparAvisos();
                                setEdicao(null);
                                setPainelInscritos(null);
                                setExclusao(linha);
                              }}
                            >
                              Excluir
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {registrosFiltrados.length > limiteTabela && (
            <div className="paginacao-lote">
              <p>
                Exibindo {numeroCurto(registrosVisiveis.length)} de {numeroCurto(registrosFiltrados.length)} registros
              </p>
              <button
                type="button"
                onClick={() => setLimiteTabela(atual => atual + TAMANHO_LOTE_TABELA)}
              >
                Mostrar mais registros
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
