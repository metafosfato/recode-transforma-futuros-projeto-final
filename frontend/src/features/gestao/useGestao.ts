import { useCallback, useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { api, ErroApi, extrairMensagemErro } from '../../shared/api/httpClient';
import type { InscritoTurma } from '../../shared/types/inscricoes';
import type { Formacao, Organizacao, StatusOrganizacao, Turma } from '../../shared/types/ofertas';
import type { RespostaAuthMe, UsuarioAutenticado } from '../../shared/types/sessao';
import type { DadosGestao, RecursoGestao, RegistroGestao, ResultadoMutacao, ValoresPayload } from './gestao.types';

export const DADOS_GESTAO_VAZIOS: DadosGestao = { organizacoes: [], formacoes: [], turmas: [] };

function chaveAcessoGestao(usuario: UsuarioAutenticado | null): string | null {
  if (usuario?.papel !== 'ADMIN' && usuario?.papel !== 'ORGANIZACAO') return null;
  return [usuario.id, usuario.papel, usuario.organizacaoId].join(':');
}

async function buscarDadosGestao(): Promise<DadosGestao> {
  const [organizacoes, formacoes, turmas] = await Promise.all([
    api<Organizacao[]>('organizacoes'),
    api<Formacao[]>('formacoes'),
    api<Turma[]>('turmas'),
  ]);
  return { organizacoes, formacoes, turmas };
}

interface OpcoesGestao {
  usuario: UsuarioAutenticado | null;
  deveCarregar: boolean;
  emFixture: boolean;
  aoRevalidarUsuario: (usuario: UsuarioAutenticado | null) => void;
  atualizarDadosSimulados: Dispatch<SetStateAction<DadosGestao>>;
}

export function useGestao({
  usuario,
  deveCarregar,
  emFixture,
  aoRevalidarUsuario,
  atualizarDadosSimulados,
}: OpcoesGestao) {
  const [dadosGestao, setDadosGestao] = useState(DADOS_GESTAO_VAZIOS);
  const [gestaoCarregada, setGestaoCarregada] = useState(false);
  const [carregandoGestao, setCarregandoGestao] = useState(false);
  const [erroGestao, setErroGestao] = useState('');
  const usuarioRef = useRef(usuario);
  usuarioRef.current = usuario;

  const chaveGestao = chaveAcessoGestao(usuario);

  const limparGestao = useCallback(() => {
    setDadosGestao(DADOS_GESTAO_VAZIOS);
    setGestaoCarregada(false);
  }, []);

  const atualizarListaGestao = useCallback(async () => {
    if (emFixture || !chaveGestao) return;
    const dados = await buscarDadosGestao();
    if (chaveAcessoGestao(usuarioRef.current) === chaveGestao) {
      setDadosGestao(dados);
    }
  }, [emFixture, chaveGestao]);

  const carregarGestao = useCallback(async () => {
    if (emFixture || !chaveGestao) return;
    const temMesmoAcesso = () => chaveAcessoGestao(usuarioRef.current) === chaveGestao;
    setErroGestao('');
    setCarregandoGestao(true);
    try {
      await atualizarListaGestao();
      if (temMesmoAcesso()) setGestaoCarregada(true);
    } catch (erro) {
      if (temMesmoAcesso()) setErroGestao(extrairMensagemErro(erro));
    } finally {
      if (temMesmoAcesso()) setCarregandoGestao(false);
    }
  }, [atualizarListaGestao, chaveGestao, emFixture]);

  useEffect(() => {
    if (deveCarregar) void carregarGestao();
  }, [carregarGestao, deveCarregar]);

  const sincronizarAposProibido = useCallback(async () => {
    const anterior = usuarioRef.current;
    if (emFixture || !anterior) return;
    try {
      const res = await api<RespostaAuthMe>('auth/me');
      if (usuarioRef.current !== anterior) return;
      const atualizado = res.autenticado ? res.usuario : null;
      aoRevalidarUsuario(atualizado);
      if (chaveAcessoGestao(atualizado) !== chaveAcessoGestao(anterior)) {
        limparGestao();
      } else if (atualizado?.organizacaoStatus) {
        const { organizacaoId, organizacaoStatus } = atualizado;
        setDadosGestao(atual => {
          const mudou = atual.organizacoes.some(org => org.id === organizacaoId && org.status !== organizacaoStatus);
          if (!mudou) return atual;
          return {
            ...atual,
            organizacoes: atual.organizacoes.map(org => (
              org.id === organizacaoId ? { ...org, status: organizacaoStatus } : org
            )),
          };
        });
      }
    } catch {
      // Preserva a mensagem original de 403 se a sincronização falhar.
    }
  }, [aoRevalidarUsuario, emFixture, limparGestao]);

  async function salvar(recurso: RecursoGestao, item: ValoresPayload, id?: number): Promise<ResultadoMutacao> {
    if (emFixture) {
      atualizarDadosSimulados(atual => {
        const lista = atual[recurso] as RegistroGestao[];
        const proximoId = id ?? (lista.reduce((m, l) => Math.max(m, l.id), 0) + 1);
        const salvo = { ...item, id: proximoId } as unknown as RegistroGestao;
        return {
          ...atual,
          [recurso]: id ? lista.map(linha => (linha.id === id ? salvo : linha)) : [...lista, salvo],
        };
      });
      return { sincronizado: true };
    }

    try {
      if (id !== undefined) {
        await api<void>(`${recurso}/${id}`, { metodo: 'PUT', dados: item });
        setDadosGestao(atual => ({
          ...atual,
          [recurso]: (atual[recurso] as RegistroGestao[]).map(linha => (
            linha.id === id ? ({ ...linha, ...item, id } as RegistroGestao) : linha
          )),
        }));
        try {
          const atualizado = await api<RegistroGestao>(`${recurso}/${id}`);
          setDadosGestao(atual => ({
            ...atual,
            [recurso]: (atual[recurso] as RegistroGestao[]).map(linha => (
              linha.id === id ? atualizado : linha
            )),
          }));
          return { sincronizado: true };
        } catch {
          return { sincronizado: false };
        }
      }

      const criado = await api<RegistroGestao>(recurso, { metodo: 'POST', dados: item });
      setDadosGestao(atual => ({
        ...atual,
        [recurso]: [...(atual[recurso] as RegistroGestao[]), criado],
      }));
      try {
        const lista = await api<RegistroGestao[]>(recurso);
        setDadosGestao(atual => ({
          ...atual,
          [recurso]: lista,
        }));
        return { sincronizado: true };
      } catch {
        return { sincronizado: false };
      }
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 403) void sincronizarAposProibido();
      throw erro;
    }
  }

  async function excluir(recurso: RecursoGestao, id: number): Promise<ResultadoMutacao> {
    if (emFixture) {
      atualizarDadosSimulados(atual => ({
        ...atual,
        [recurso]: (atual[recurso] as RegistroGestao[]).filter(linha => linha.id !== id),
      }));
      return { sincronizado: true };
    }
    try {
      await api<void>(`${recurso}/${id}`, { metodo: 'DELETE' });
      setDadosGestao(atual => ({
        ...atual,
        [recurso]: (atual[recurso] as RegistroGestao[]).filter(linha => linha.id !== id),
      }));
      try {
        const lista = await api<RegistroGestao[]>(recurso);
        setDadosGestao(atual => ({
          ...atual,
          [recurso]: lista,
        }));
        return { sincronizado: true };
      } catch {
        return { sincronizado: false };
      }
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 403) void sincronizarAposProibido();
      throw erro;
    }
  }

  async function alterarStatusOrganizacao(id: number, status: StatusOrganizacao): Promise<ResultadoMutacao> {
    if (emFixture) {
      atualizarDadosSimulados(atual => ({
        ...atual,
        organizacoes: atual.organizacoes.map(o => (o.id === id ? { ...o, status } : o)),
      }));
      return { sincronizado: true };
    }
    try {
      await api<void>(`organizacoes/${id}/status`, { metodo: 'PATCH', dados: { status } });
      setDadosGestao(atual => ({
        ...atual,
        organizacoes: atual.organizacoes.map(o => (o.id === id ? { ...o, status } : o)),
      }));
      try {
        const lista = await api<Organizacao[]>('organizacoes');
        setDadosGestao(atual => ({
          ...atual,
          organizacoes: lista,
        }));
        return { sincronizado: true };
      } catch {
        return { sincronizado: false };
      }
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 403) void sincronizarAposProibido();
      throw erro;
    }
  }

  async function carregarInscritos(turmaId: number): Promise<InscritoTurma[]> {
    if (emFixture) return [];
    try {
      return await api<InscritoTurma[]>(`turmas/${turmaId}/inscricoes`);
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 403) void sincronizarAposProibido();
      throw erro;
    }
  }

  return {
    chave: chaveGestao,
    dados: dadosGestao,
    carregada: gestaoCarregada,
    carregando: carregandoGestao,
    erro: erroGestao,
    carregar: carregarGestao,
    atualizarLista: atualizarListaGestao,
    limpar: limparGestao,
    salvar,
    excluir,
    alterarStatusOrganizacao,
    carregarInscritos,
  };
}
