import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent, MouseEvent } from 'react';
import { ErroApi, extrairMensagemErro } from '../../shared/api/httpClient';
import { numeroCurto, simplificar } from '../../shared/formatadores/texto';
import type { DadosGestao, RecursoGestao, RegistroGestao, ResultadoMutacao, ValoresPayload } from './gestao.types';
import type { InscritoTurma } from '../../shared/types/inscricoes';
import type { Organizacao, StatusOrganizacao, Turma } from '../../shared/types/ofertas';
import type { UsuarioAutenticado } from '../../shared/types/sessao';
import { DialogoModal } from '../../shared/ui/DialogoModal';
import {
  ORDEM_RECURSOS,
  descricaoRegistro,
  obterTitulosRepetidos,
  obterValorCampo,
  recursos,
  rotuloCampo,
  statusOrganizacaoRotulos,
} from './configRecursos';
import type { RecursoConfig } from './configRecursos';
import { Campo, validarCampo } from './estrategiasCampo';
import { estadoInicialGestao, gestaoReducer } from './gestaoReducer';

interface EditorProps {
  tipo: RecursoGestao;
  recurso: RecursoConfig;
  atual: Partial<RegistroGestao>;
  dados: DadosGestao;
  usuario: UsuarioAutenticado | null;
  ocupado: boolean;
  errosServidor: Record<string, string> | null;
  onSave: (item: ValoresPayload, id?: number) => Promise<void>;
  onCancel: () => void;
}

function Editor({ tipo, recurso, atual, dados, usuario, ocupado, errosServidor, onSave, onCancel }: EditorProps) {
  const formRef = useRef<HTMLFormElement | null>(null);
  const [errosCampo, setErrosCampo] = useState<Record<string, string>>({});
  const [inicioValor, setInicioValor] = useState(() => {
    const val = obterValorCampo(atual, 'inicio');
    return typeof val === 'string' ? val : '';
  });
  const [modalidadeValor, setModalidadeValor] = useState(() => {
    const val = obterValorCampo(atual, 'modalidade');
    return typeof val === 'string' ? val : '';
  });

  useEffect(() => {
    const primeiro = formRef.current?.querySelector<HTMLElement>(
      'input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
    );
    primeiro?.focus();
  }, []);

  useEffect(() => {
    if (!errosServidor || Object.keys(errosServidor).length === 0) return;
    setErrosCampo(errosServidor);
    const primeiroInvalido = recurso.campos.find(campo => Boolean(errosServidor[campo.id]));
    if (primeiroInvalido) {
      formRef.current?.querySelector<HTMLElement>(`#campo-${primeiroInvalido.id}`)?.focus();
    }
  }, [errosServidor, recurso]);

  function limparErro(campoId: string): void {
    setErrosCampo(anterior => {
      if (!anterior[campoId]) return anterior;
      const proximo = { ...anterior };
      delete proximo[campoId];
      return proximo;
    });
  }

  function aoPressionarTecla(event: KeyboardEvent<HTMLFormElement>): void {
    if (event.key === 'Escape' && !ocupado) {
      event.preventDefault();
      onCancel();
    }
  }

  function enviar(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const valores = new FormData(event.currentTarget);
    if (tipo === 'formacoes' && usuario?.papel === 'ORGANIZACAO' && usuario.organizacaoId) {
      valores.set('organizacaoId', String(usuario.organizacaoId));
    }

    const novosErros: Record<string, string> = {};
    for (const campo of recurso.campos) {
      if (campo.apenasLeituraOrg && usuario?.papel !== 'ADMIN') continue;
      const erro = validarCampo(campo, valores.get(campo.id), valores);
      if (erro) novosErros[campo.id] = erro;
    }

    if (Object.keys(novosErros).length > 0) {
      setErrosCampo(novosErros);
      const primeiroInvalido = recurso.campos.find(campo => Boolean(novosErros[campo.id]));
      if (primeiroInvalido) {
        formRef.current?.querySelector<HTMLElement>(`#campo-${primeiroInvalido.id}`)?.focus();
      }
      return;
    }

    const item: ValoresPayload = {};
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

export interface GestaoProps {
  dados: DadosGestao;
  usuario: UsuarioAutenticado | null;
  salvar: (recurso: RecursoGestao, item: ValoresPayload, id?: number) => Promise<ResultadoMutacao | void>;
  excluir: (recurso: RecursoGestao, id: number) => Promise<ResultadoMutacao | void>;
  alterarStatusOrganizacao: (id: number, status: StatusOrganizacao) => Promise<ResultadoMutacao | void>;
  carregarInscritos: (turmaId: number) => Promise<InscritoTurma[]>;
  atualizarLista?: () => Promise<void>;
}

const AVISO_SYNC_FALHA = 'Operação confirmada no servidor, mas não foi possível atualizar a lista automaticamente.';

export function Gestao({
  dados,
  usuario,
  salvar,
  excluir,
  alterarStatusOrganizacao,
  carregarInscritos,
  atualizarLista,
}: GestaoProps) {
  const [estado, dispatch] = useReducer(gestaoReducer, estadoInicialGestao);
  const [focoPendente, setFocoPendente] = useState<'nenhum' | 'status' | 'gatilho'>('nenhum');

  const gatilhoRef = useRef<HTMLButtonElement | null>(null);
  const statusRef = useRef<HTMLParagraphElement | null>(null);
  const cancelarExclusaoRef = useRef<HTMLButtonElement | null>(null);
  const novoBotaoRef = useRef<HTMLButtonElement | null>(null);
  const fecharInscritosRef = useRef<HTMLButtonElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const ocupado = estado.statusOperacao !== 'ocioso';
  const ehAdmin = usuario?.papel === 'ADMIN';
  const recurso = recursos[estado.tipo];
  const faltando = recurso.campos.find(campo => campo.fonte && dados[campo.fonte].length === 0);
  const repetidos = useMemo(() => obterTitulosRepetidos(dados.formacoes), [dados.formacoes]);
  const colunasVisiveis = useMemo(
    () => recurso.campos.filter(campo => campo.type !== 'textarea' && campo.id !== 'localAula'),
    [recurso],
  );

  const minhaOrg = !ehAdmin && dados.organizacoes.length > 0 ? dados.organizacoes[0] : null;
  const situacaoOrg = minhaOrg?.status ?? usuario?.organizacaoStatus ?? undefined;
  const somenteLeitura = !ehAdmin && situacaoOrg === 'SUSPENSA';

  useEffect(() => {
    if (somenteLeitura) {
      dispatch({ type: 'FORCAR_SOMENTE_LEITURA' });
    }
  }, [somenteLeitura]);

  useEffect(() => {
    dispatch({ type: 'RESETAR_LOTE' });
  }, [dados]);

  const registrosFiltrados = useMemo(() => {
    const listaAtual = dados[estado.tipo] as readonly RegistroGestao[];
    const termo = simplificar(estado.busca.trim());
    if (!termo) return listaAtual;
    return listaAtual.filter(linha => {
      const textoColunas = colunasVisiveis.map(campo => rotuloCampo(campo, linha, dados, repetidos)).join(' ');
      const extraDescricao = 'descricao' in linha ? linha.descricao : '';
      const extraLocal = 'localAula' in linha ? (linha.localAula ?? '') : '';
      return simplificar(`${textoColunas} ${extraDescricao} ${extraLocal}`).includes(termo);
    });
  }, [estado.busca, estado.tipo, colunasVisiveis, dados, repetidos]);

  const registrosVisiveis = useMemo(
    () => registrosFiltrados.slice(0, estado.limiteTabela),
    [registrosFiltrados, estado.limiteTabela],
  );

  useEffect(() => {
    if (focoPendente === 'nenhum') return;
    if (focoPendente === 'status') {
      if (statusRef.current?.isConnected) {
        statusRef.current.focus();
      } else if (novoBotaoRef.current?.isConnected) {
        novoBotaoRef.current.focus();
      } else {
        const indiceAtivo = ORDEM_RECURSOS.indexOf(estado.tipo);
        tabRefs.current[indiceAtivo]?.focus();
      }
      gatilhoRef.current = null;
      setFocoPendente('nenhum');
      return;
    }

    if (gatilhoRef.current?.isConnected) {
      gatilhoRef.current.focus();
    } else if (novoBotaoRef.current?.isConnected) {
      novoBotaoRef.current.focus();
    } else if (statusRef.current?.isConnected) {
      statusRef.current.focus();
    } else {
      const indiceAtivo = ORDEM_RECURSOS.indexOf(estado.tipo);
      tabRefs.current[indiceAtivo]?.focus();
    }
    gatilhoRef.current = null;
    setFocoPendente('nenhum');
  }, [focoPendente, estado.tipo, estado.mensagem]);

  function aoTeclaTab(indiceAtual: number, event: KeyboardEvent<HTMLButtonElement>): void {
    if (ocupado) return;
    const total = ORDEM_RECURSOS.length;
    let proximoIndice: number | null = null;
    if (event.key === 'ArrowRight') {
      proximoIndice = (indiceAtual + 1) % total;
    } else if (event.key === 'ArrowLeft') {
      proximoIndice = (indiceAtual - 1 + total) % total;
    } else if (event.key === 'Home') {
      proximoIndice = 0;
    } else if (event.key === 'End') {
      proximoIndice = total - 1;
    }
    if (proximoIndice === null) return;
    event.preventDefault();
    const proximoTipo = ORDEM_RECURSOS[proximoIndice];
    if (!proximoTipo) return;
    dispatch({ type: 'TROCAR_ABA', tipo: proximoTipo });
    tabRefs.current[proximoIndice]?.focus();
  }

  async function editarOuCriar(item: ValoresPayload, id?: number): Promise<void> {
    dispatch({ type: 'SALVAMENTO_INICIADO' });
    try {
      const resultado = await salvar(estado.tipo, item, id);
      const falhouSync = resultado?.sincronizado === false;
      dispatch({
        type: 'SALVAMENTO_CONCLUIDO',
        mensagem: id ? 'Alterações salvas.' : 'Registro criado.',
        avisoSincronizacao: falhouSync ? AVISO_SYNC_FALHA : undefined,
      });
      setFocoPendente('status');
    } catch (falha) {
      dispatch({
        type: 'SALVAMENTO_FALHOU',
        erro: extrairMensagemErro(falha),
        errosServidor: falha instanceof ErroApi ? falha.campos : null,
      });
    }
  }

  async function confirmarExclusao(): Promise<void> {
    if (estado.painel.modo !== 'exclusao') return;
    const alvo = estado.painel.registro;
    dispatch({ type: 'EXCLUSAO_INICIADA' });
    try {
      const resultado = await excluir(estado.tipo, alvo.id);
      const falhouSync = resultado?.sincronizado === false;
      dispatch({
        type: 'EXCLUSAO_CONCLUIDA',
        mensagem: 'Registro excluído.',
        avisoSincronizacao: falhouSync ? AVISO_SYNC_FALHA : undefined,
      });
      setFocoPendente('status');
    } catch (falha) {
      dispatch({
        type: 'EXCLUSAO_FALHOU',
        erro: extrairMensagemErro(falha),
      });
      setFocoPendente('gatilho');
    }
  }

  async function moderarOrganizacao(org: Organizacao, novoStatus: StatusOrganizacao): Promise<void> {
    dispatch({ type: 'MODERACAO_INICIADA' });
    try {
      const resultado = await alterarStatusOrganizacao(org.id, novoStatus);
      const falhouSync = resultado?.sincronizado === false;
      dispatch({
        type: 'MODERACAO_CONCLUIDA',
        mensagem: `Situação de "${org.nome}" atualizada para ${statusOrganizacaoRotulos[novoStatus]}.`,
        avisoSincronizacao: falhouSync ? AVISO_SYNC_FALHA : undefined,
      });
      setFocoPendente('status');
    } catch (falha) {
      dispatch({
        type: 'MODERACAO_FALHOU',
        erro: extrairMensagemErro(falha),
      });
    }
  }

  async function abrirInscritos(turma: Turma, event: MouseEvent<HTMLButtonElement>): Promise<void> {
    gatilhoRef.current = event.currentTarget;
    dispatch({ type: 'ABRIR_INSCRITOS_INICIO' });
    try {
      const lista = await carregarInscritos(turma.id);
      dispatch({
        type: 'ABRIR_INSCRITOS_SUCESSO',
        turma,
        rotulo: descricaoRegistro('turmas', turma, dados, repetidos),
        lista,
      });
    } catch (falha) {
      dispatch({
        type: 'ABRIR_INSCRITOS_ERRO',
        erro: extrairMensagemErro(falha),
      });
    }
  }

  async function tentarAtualizarLista(): Promise<void> {
    if (!atualizarLista) return;
    dispatch({ type: 'SINCRONIZACAO_INICIADA' });
    try {
      await atualizarLista();
      dispatch({ type: 'SINCRONIZACAO_CONCLUIDA' });
    } catch (falha) {
      dispatch({
        type: 'SINCRONIZACAO_FALHOU',
        erro: extrairMensagemErro(falha, AVISO_SYNC_FALHA),
      });
    }
  }

  function cancelarExclusao(): void {
    dispatch({ type: 'FECHAR_PAINEL' });
    setFocoPendente('gatilho');
  }

  function cancelarEdicao(): void {
    dispatch({ type: 'FECHAR_PAINEL', limparAvisos: true });
    setFocoPendente('gatilho');
  }

  function fecharInscritos(): void {
    dispatch({ type: 'FECHAR_PAINEL' });
    setFocoPendente('gatilho');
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

      <div className="navegar-recursos" role="tablist" aria-label="Etapas de cadastro">
        {ORDEM_RECURSOS.map((chave, indice) => {
          const config = recursos[chave];
          const rotuloAba = !ehAdmin && chave === 'organizacoes' ? 'Minha organização' : config.plural;
          const ativo = estado.tipo === chave;
          return (
            <button
              key={chave}
              ref={el => {
                tabRefs.current[indice] = el;
              }}
              id={`aba-${chave}`}
              type="button"
              role="tab"
              aria-selected={ativo}
              aria-controls={`painel-${chave}`}
              tabIndex={ativo ? 0 : -1}
              disabled={ocupado}
              onClick={() => dispatch({ type: 'TROCAR_ABA', tipo: chave })}
              onKeyDown={event => aoTeclaTab(indice, event)}
            >
              {indice + 1}. {rotuloAba} <span className="contador-aba">{numeroCurto(dados[chave].length)}</span>
            </button>
          );
        })}
      </div>

      <div
        id={`painel-${estado.tipo}`}
        role="tabpanel"
        aria-labelledby={`aba-${estado.tipo}`}
      >
        <div className="secao-cabecalho">
          <h2>{!ehAdmin && estado.tipo === 'organizacoes' ? 'Dados da organização' : recurso.plural}</h2>
          {!somenteLeitura && (ehAdmin || estado.tipo !== 'organizacoes') && (
            <button
              ref={novoBotaoRef}
              type="button"
              className="primario"
              disabled={ocupado || Boolean(faltando)}
              aria-describedby={faltando ? 'aviso-prerequisito' : undefined}
              onClick={event => {
                gatilhoRef.current = event.currentTarget;
                dispatch({ type: 'ABRIR_NOVO' });
              }}
            >
              {recurso.novo}
            </button>
          )}
        </div>

        {faltando && !somenteLeitura && (
          <div id="aviso-prerequisito" className="aviso-prerequisito">
            <p>Cadastre uma {faltando.rotulo.toLocaleLowerCase('pt-BR')} para continuar.</p>
            <button
              type="button"
              onClick={() => {
                gatilhoRef.current = null;
                if (faltando.fonte) {
                  dispatch({ type: 'ABRIR_CADASTRO_PAI', tipo: faltando.fonte });
                }
              }}
            >
              {faltando.fonte === 'organizacoes' ? 'Cadastrar organização agora' : 'Cadastrar formação agora'}
            </button>
          </div>
        )}

        {estado.mensagem && (
          <p ref={statusRef} className="aviso" role="status" tabIndex={-1}>
            {estado.mensagem}
          </p>
        )}
        {estado.erro && <p className="aviso erro" role="alert">{estado.erro}</p>}
        {estado.avisoSincronizacao && (
          <div className="aviso erro" role="alert">
            <span>{estado.avisoSincronizacao}</span>{' '}
            {atualizarLista && (
              <button
                type="button"
                disabled={ocupado}
                onClick={() => void tentarAtualizarLista()}
              >
                {estado.statusOperacao === 'sincronizando' ? 'Atualizando…' : 'Atualizar lista'}
              </button>
            )}
          </div>
        )}

        {estado.painel.modo === 'edicao' && (
          <Editor
            key={`${estado.tipo}-${estado.painel.registro.id ?? 'novo'}`}
            tipo={estado.tipo}
            recurso={recurso}
            atual={estado.painel.registro}
            dados={dados}
            usuario={usuario}
            ocupado={ocupado}
            errosServidor={estado.errosServidor}
            onSave={editarOuCriar}
            onCancel={cancelarEdicao}
          />
        )}

        {estado.painel.modo === 'exclusao' && (
          <DialogoModal
            tituloId="titulo-confirmacao"
            ocupado={ocupado}
            focoInicialRef={cancelarExclusaoRef}
            aoFechar={cancelarExclusao}
          >
            <p id="titulo-confirmacao">
              Excluir <strong>&ldquo;{descricaoRegistro(estado.tipo, estado.painel.registro, dados, repetidos)}&rdquo;</strong>?
            </p>
            <div className="botoes">
              <button ref={cancelarExclusaoRef} type="button" disabled={ocupado} onClick={cancelarExclusao}>
                Cancelar exclusão
              </button>
              <button type="button" disabled={ocupado} className="perigo" onClick={() => void confirmarExclusao()}>
                Confirmar exclusão
              </button>
            </div>
          </DialogoModal>
        )}

        {estado.painel.modo === 'inscritos' && (
          <DialogoModal
            tituloId="titulo-painel-inscritos"
            className="confirmacao painel-inscritos"
            focoInicialRef={fecharInscritosRef}
            aoFechar={fecharInscritos}
          >
            <div className="secao-cabecalho">
              <h2 id="titulo-painel-inscritos">Inscritos — {estado.painel.rotulo}</h2>
              <button ref={fecharInscritosRef} type="button" onClick={fecharInscritos}>
                Fechar lista
              </button>
            </div>
            {estado.painel.lista.length === 0 ? (
              <p className="estado-vazio">Nenhum aluno inscrito nesta turma até o momento.</p>
            ) : (
              <ul className="lista-inscritos">
                {estado.painel.lista.map(inscrito => (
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
          </DialogoModal>
        )}

        {dados[estado.tipo].length > 1 && (
          <div className="barra-gestao">
            <label htmlFor="busca-gestao">Filtrar registros</label>
            <div className="busca-linha">
              <input
                id="busca-gestao"
                type="search"
                enterKeyHint="search"
                placeholder="Buscar na tabela atual"
                value={estado.busca}
                onChange={event => dispatch({ type: 'ALTERAR_BUSCA', busca: event.target.value })}
              />
              {estado.busca && (
                <button type="button" onClick={() => dispatch({ type: 'ALTERAR_BUSCA', busca: '' })}>
                  Limpar busca
                </button>
              )}
            </div>
          </div>
        )}

        {dados[estado.tipo].length === 0 ? (
          <p className="estado-vazio">Nenhum registro cadastrado.</p>
        ) : registrosFiltrados.length === 0 ? (
          <div className="estado-vazio">
            <p>Nenhum registro encontrado para &ldquo;{estado.busca}&rdquo;.</p>
            <button type="button" onClick={() => dispatch({ type: 'ALTERAR_BUSCA', busca: '' })}>
              Limpar busca
            </button>
          </div>
        ) : (
          <>
            <div
              className="tabela"
              tabIndex={0}
              role="region"
              aria-label={`Registros de ${recurso.plural.toLocaleLowerCase('pt-BR')}`}
            >
              <table>
                <thead>
                  <tr>
                    {colunasVisiveis.map(campo => <th key={campo.id} scope="col">{campo.rotulo}</th>)}
                    {!somenteLeitura && <th scope="col">Ações</th>}
                  </tr>
                </thead>
                <tbody>
                  {registrosVisiveis.map(linha => {
                    const rotulo = descricaoRegistro(estado.tipo, linha, dados, repetidos);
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
                            {ehAdmin && estado.tipo === 'organizacoes' && 'status' in linha && linha.status !== 'APROVADA' && (
                              <button
                                type="button"
                                className="primario"
                                disabled={ocupado}
                                aria-label={`Aprovar ${rotulo}`}
                                onClick={() => void moderarOrganizacao(linha as Organizacao, 'APROVADA')}
                              >
                                Aprovar
                              </button>
                            )}
                            {ehAdmin && estado.tipo === 'organizacoes' && 'status' in linha && linha.status === 'APROVADA' && (
                              <button
                                type="button"
                                disabled={ocupado}
                                aria-label={`Suspender ${rotulo}`}
                                onClick={() => void moderarOrganizacao(linha as Organizacao, 'SUSPENSA')}
                              >
                                Suspender
                              </button>
                            )}
                            {estado.tipo === 'turmas' && (
                              <button
                                type="button"
                                disabled={ocupado}
                                aria-label={`Ver inscritos de ${rotulo}`}
                                onClick={event => void abrirInscritos(linha as Turma, event)}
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
                                dispatch({ type: 'ABRIR_EDICAO', registro: linha });
                              }}
                            >
                              Editar
                            </button>
                            {(ehAdmin || estado.tipo !== 'organizacoes') && (
                              <button
                                type="button"
                                disabled={ocupado}
                                aria-label={`Excluir ${rotulo}`}
                                onClick={event => {
                                  gatilhoRef.current = event.currentTarget;
                                  dispatch({ type: 'ABRIR_EXCLUSAO', registro: linha });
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
            {registrosFiltrados.length > estado.limiteTabela && (
              <div className="paginacao-lote">
                <p>
                  Exibindo {numeroCurto(registrosVisiveis.length)} de {numeroCurto(registrosFiltrados.length)} registros
                </p>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'MOSTRAR_MAIS' })}
                >
                  Mostrar mais registros
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
