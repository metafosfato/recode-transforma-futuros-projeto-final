import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { api, ErroApi, extrairMensagemErro } from '../../shared/api/httpClient';
import { padraoEmail } from '../../shared/formatadores/texto';
import type { RespostaAuthSessao, TipoCadastro, UsuarioAutenticado } from '../../shared/types/dominio';

function formatarEsperaCurta(segundos: number): string {
  if (segundos >= 60) {
    const min = Math.floor(segundos / 60);
    const seg = segundos % 60;
    return `${min}m ${String(seg).padStart(2, '0')}s`;
  }
  return `${segundos}s`;
}

function formatarEsperaExtenso(segundos: number): string {
  if (segundos >= 60) {
    const min = Math.ceil(segundos / 60);
    return min === 1 ? '1 minuto' : `${min} minutos`;
  }
  return segundos === 1 ? '1 segundo' : `${segundos} segundos`;
}

function useContagemRegressiva() {
  const [segundosRestantes, setSegundosRestantes] = useState(0);
  const ativo = segundosRestantes > 0;

  useEffect(() => {
    if (!ativo) return undefined;
    const id = setInterval(() => {
      setSegundosRestantes(atual => (atual <= 1 ? 0 : atual - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [ativo]);

  const iniciar = useCallback((segundos: number) => {
    setSegundosRestantes(Math.max(1, Math.ceil(segundos)));
  }, []);

  const limpar = useCallback(() => {
    setSegundosRestantes(0);
  }, []);

  return { segundosRestantes, iniciar, limpar };
}

export interface EntrarProps {
  voltarPara: string | null;
  avisoSessao: string;
  aoAutenticar: (usuario: UsuarioAutenticado, voltarPara: string | null) => void;
  aoNavegar: (destino: string) => void;
}

export function Entrar({ voltarPara, avisoSessao, aoAutenticar, aoNavegar }: EntrarProps) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const { segundosRestantes, iniciar, limpar } = useContagemRegressiva();
  const emailRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    emailRef.current?.focus();
  }, []);

  async function enviar(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (segundosRestantes > 0) return;
    setErroGeral('');
    const novosErros: Record<string, string> = {};
    const emailLimpo = email.trim();

    if (!emailLimpo || !padraoEmail.test(emailLimpo)) {
      novosErros.email = 'Informe um e-mail válido.';
    }
    if (!senha) {
      novosErros.senha = 'Informe sua senha.';
    }

    if (Object.keys(novosErros).length > 0) {
      setErros(novosErros);
      const primeiro = novosErros.email ? 'entrar-email' : 'entrar-senha';
      document.getElementById(primeiro)?.focus();
      return;
    }

    setOcupado(true);
    try {
      const resposta = await api<RespostaAuthSessao>('auth/login', {
        metodo: 'POST',
        dados: { email: emailLimpo, senha },
      });
      aoAutenticar(resposta.usuario, voltarPara);
    } catch (falha) {
      if (falha instanceof ErroApi && falha.status === 429 && falha.retryAfter) {
        iniciar(falha.retryAfter);
        setErroGeral(
          `Muitas tentativas de login. Aguarde ${formatarEsperaExtenso(falha.retryAfter)} ou revise o e-mail informado.`,
        );
      } else {
        setErroGeral(extrairMensagemErro(falha));
      }
      if (falha instanceof ErroApi && falha.campos) {
        setErros(falha.campos);
      }
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="limite pagina-auth" aria-labelledby="titulo-entrar">
      <div className="cartao-auth">
        <h1 id="titulo-entrar">Entrar na Ponte</h1>
        <p className="auth-subtitulo">
          Acesse sua conta para acompanhar inscrições ou gerenciar as turmas da sua organização.
        </p>

        {avisoSessao && !erroGeral && (
          <p className="aviso" role="status">
            {avisoSessao}
          </p>
        )}

        {erroGeral && (
          <p className="aviso erro" role="alert">
            {erroGeral}
          </p>
        )}

        <form onSubmit={enviar} aria-busy={ocupado} noValidate>
          <fieldset disabled={ocupado}>
            <div className="campo-formulario">
              <label htmlFor="entrar-email">E-mail</label>
              <input
                ref={emailRef}
                id="entrar-email"
                name="email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                value={email}
                aria-invalid={erros.email ? true : undefined}
                aria-describedby={erros.email ? 'erro-entrar-email' : undefined}
                onChange={e => {
                  setEmail(e.target.value);
                  setErros(prev => ({ ...prev, email: '' }));
                  if (segundosRestantes > 0) {
                    limpar();
                    setErroGeral('');
                  }
                }}
              />
              {erros.email && <span id="erro-entrar-email" className="erro-campo">{erros.email}</span>}
            </div>

            <div className="campo-formulario">
              <label htmlFor="entrar-senha">Senha</label>
              <input
                id="entrar-senha"
                name="senha"
                type="password"
                autoComplete="current-password"
                value={senha}
                aria-invalid={erros.senha ? true : undefined}
                aria-describedby={erros.senha ? 'erro-entrar-senha' : undefined}
                onChange={e => {
                  setSenha(e.target.value);
                  setErros(prev => ({ ...prev, senha: '' }));
                }}
              />
              {erros.senha && <span id="erro-entrar-senha" className="erro-campo">{erros.senha}</span>}
            </div>

            <div className="botoes">
              <button type="submit" className="primario" disabled={ocupado || segundosRestantes > 0}>
                {ocupado
                  ? 'Entrando…'
                  : segundosRestantes > 0
                    ? <span className="contagem-regressiva">Aguarde {formatarEsperaCurta(segundosRestantes)}</span>
                    : 'Entrar'}
              </button>
              <a
                className="botao"
                href={voltarPara ? `/cadastro?voltar=${encodeURIComponent(voltarPara)}` : '/cadastro'}
                onClick={e => {
                  e.preventDefault();
                  aoNavegar(voltarPara ? `/cadastro?voltar=${encodeURIComponent(voltarPara)}` : '/cadastro');
                }}
              >
                Criar conta
              </a>
            </div>
          </fieldset>
        </form>
      </div>
    </section>
  );
}

export interface CadastroProps {
  tipoInicial?: TipoCadastro;
  voltarPara: string | null;
  aoAutenticar: (usuario: UsuarioAutenticado, voltarPara: string | null) => void;
  aoNavegar: (destino: string) => void;
}

export function Cadastro({ tipoInicial = 'ALUNO', voltarPara, aoAutenticar, aoNavegar }: CadastroProps) {
  const [tipo, setTipo] = useState<TipoCadastro>(() => (tipoInicial === 'ORGANIZACAO' ? 'ORGANIZACAO' : 'ALUNO'));
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [organizacaoNome, setOrganizacaoNome] = useState('');
  const [cidade, setCidade] = useState('');
  const [telefone, setTelefone] = useState('');
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const { segundosRestantes, iniciar } = useContagemRegressiva();
  const nomeRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    nomeRef.current?.focus();
  }, []);

  function limparErro(campo: string): void {
    setErros(prev => {
      if (!prev[campo]) return prev;
      const next = { ...prev };
      delete next[campo];
      return next;
    });
  }

  async function enviar(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (segundosRestantes > 0) return;
    setErroGeral('');
    const novos: Record<string, string> = {};

    if (!nome.trim()) novos.nome = 'Informe seu nome.';
    if (!email.trim() || !padraoEmail.test(email.trim())) novos.email = 'Informe um e-mail válido.';
    if (senha.length < 6) novos.senha = 'A senha deve ter pelo menos 6 caracteres.';

    if (tipo === 'ORGANIZACAO') {
      if (!organizacaoNome.trim()) novos.organizacaoNome = 'Informe o nome da organização.';
      if (!cidade.trim()) novos.cidade = 'Informe a cidade da organização.';
    }

    if (Object.keys(novos).length > 0) {
      setErros(novos);
      const ordem = ['nome', 'email', 'senha', 'organizacaoNome', 'cidade'];
      const primeiro = ordem.find(c => Boolean(novos[c]));
      if (primeiro) document.getElementById(`cad-${primeiro}`)?.focus();
      return;
    }

    setOcupado(true);
    try {
      const resposta = await api<RespostaAuthSessao>('auth/cadastro', {
        metodo: 'POST',
        dados: {
          tipo,
          nome: nome.trim(),
          email: email.trim(),
          senha,
          organizacaoNome: tipo === 'ORGANIZACAO' ? organizacaoNome.trim() : null,
          cidade: tipo === 'ORGANIZACAO' ? cidade.trim() : null,
          telefone: tipo === 'ORGANIZACAO' && telefone.trim() ? telefone.trim() : null,
        },
      });
      aoAutenticar(resposta.usuario, voltarPara);
    } catch (falha) {
      if (falha instanceof ErroApi && falha.status === 429 && falha.retryAfter) {
        iniciar(falha.retryAfter);
        setErroGeral(
          `Muitas tentativas de cadastro. Aguarde ${formatarEsperaExtenso(falha.retryAfter)} e tente novamente.`,
        );
      } else {
        setErroGeral(extrairMensagemErro(falha));
      }
      if (falha instanceof ErroApi && falha.campos) {
        setErros(falha.campos);
      }
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="limite pagina-auth" aria-labelledby="titulo-cadastro">
      <div className="cartao-auth">
        <h1 id="titulo-cadastro">Criar conta</h1>
        <p className="auth-subtitulo">
          Escolha o tipo de perfil para participar das formações ou publicar ofertas da sua organização.
        </p>

        <div className="navegar-recursos seletor-papel" role="group" aria-label="Tipo de conta">
          <button
            type="button"
            aria-pressed={tipo === 'ALUNO'}
            disabled={ocupado}
            onClick={() => {
              setTipo('ALUNO');
              setErros({});
            }}
          >
            Quero estudar
          </button>
          <button
            type="button"
            aria-pressed={tipo === 'ORGANIZACAO'}
            disabled={ocupado}
            onClick={() => {
              setTipo('ORGANIZACAO');
              setErros({});
            }}
          >
            Sou uma organização
          </button>
        </div>

        {tipo === 'ORGANIZACAO' && (
          <p className="aviso" role="status">
            Novas organizações entram em análise antes de aparecerem no catálogo público, mas você já pode estruturar suas formações.
          </p>
        )}

        {erroGeral && (
          <p className="aviso erro" role="alert">
            {erroGeral}
          </p>
        )}

        <form onSubmit={enviar} aria-busy={ocupado} noValidate>
          <fieldset disabled={ocupado}>
            <div className="campo-formulario">
              <label htmlFor="cad-nome">
                {tipo === 'ORGANIZACAO' ? 'Nome do responsável' : 'Seu nome completo'}
              </label>
              <input
                ref={nomeRef}
                id="cad-nome"
                name="nome"
                maxLength={120}
                autoComplete="name"
                value={nome}
                aria-invalid={erros.nome ? true : undefined}
                aria-describedby={erros.nome ? 'erro-cad-nome' : undefined}
                onChange={e => {
                  setNome(e.target.value);
                  limparErro('nome');
                }}
              />
              {erros.nome && <span id="erro-cad-nome" className="erro-campo">{erros.nome}</span>}
            </div>

            <div className="campo-formulario">
              <label htmlFor="cad-email">
                {tipo === 'ORGANIZACAO' ? 'E-mail institucional' : 'E-mail'}
              </label>
              <input
                id="cad-email"
                name="email"
                type="email"
                maxLength={180}
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                value={email}
                aria-invalid={erros.email ? true : undefined}
                aria-describedby={erros.email ? 'erro-cad-email' : undefined}
                onChange={e => {
                  setEmail(e.target.value);
                  limparErro('email');
                }}
              />
              {erros.email && <span id="erro-cad-email" className="erro-campo">{erros.email}</span>}
            </div>

            <div className="campo-formulario">
              <label htmlFor="cad-senha">Senha (mínimo de 6 caracteres)</label>
              <input
                id="cad-senha"
                name="senha"
                type="password"
                maxLength={100}
                autoComplete="new-password"
                value={senha}
                aria-invalid={erros.senha ? true : undefined}
                aria-describedby={erros.senha ? 'erro-cad-senha' : undefined}
                onChange={e => {
                  setSenha(e.target.value);
                  limparErro('senha');
                }}
              />
              {erros.senha && <span id="erro-cad-senha" className="erro-campo">{erros.senha}</span>}
            </div>

            {tipo === 'ORGANIZACAO' && (
              <>
                <div className="campo-formulario">
                  <label htmlFor="cad-organizacaoNome">Nome da organização</label>
                  <input
                    id="cad-organizacaoNome"
                    name="organizacaoNome"
                    maxLength={120}
                    value={organizacaoNome}
                    aria-invalid={erros.organizacaoNome ? true : undefined}
                    aria-describedby={erros.organizacaoNome ? 'erro-cad-organizacaoNome' : undefined}
                    onChange={e => {
                      setOrganizacaoNome(e.target.value);
                      limparErro('organizacaoNome');
                    }}
                  />
                  {erros.organizacaoNome && (
                    <span id="erro-cad-organizacaoNome" className="erro-campo">{erros.organizacaoNome}</span>
                  )}
                </div>

                <div className="campo-formulario">
                  <label htmlFor="cad-cidade">Cidade e estado</label>
                  <input
                    id="cad-cidade"
                    name="cidade"
                    maxLength={120}
                    placeholder="Ex.: Porto Alegre, RS"
                    value={cidade}
                    aria-invalid={erros.cidade ? true : undefined}
                    aria-describedby={erros.cidade ? 'erro-cad-cidade' : undefined}
                    onChange={e => {
                      setCidade(e.target.value);
                      limparErro('cidade');
                    }}
                  />
                  {erros.cidade && <span id="erro-cad-cidade" className="erro-campo">{erros.cidade}</span>}
                </div>

                <div className="campo-formulario">
                  <label htmlFor="cad-telefone">Telefone ou WhatsApp (opcional)</label>
                  <input
                    id="cad-telefone"
                    name="telefone"
                    maxLength={30}
                    placeholder="(51) 99999-0000"
                    value={telefone}
                    onChange={e => setTelefone(e.target.value)}
                  />
                </div>
              </>
            )}

            <div className="botoes">
              <button type="submit" className="primario" disabled={ocupado || segundosRestantes > 0}>
                {ocupado
                  ? 'Criando conta…'
                  : segundosRestantes > 0
                    ? <span className="contagem-regressiva">Aguarde {formatarEsperaCurta(segundosRestantes)}</span>
                    : 'Criar conta'}
              </button>
              <a
                className="botao"
                href={voltarPara ? `/entrar?voltar=${encodeURIComponent(voltarPara)}` : '/entrar'}
                onClick={e => {
                  e.preventDefault();
                  aoNavegar(voltarPara ? `/entrar?voltar=${encodeURIComponent(voltarPara)}` : '/entrar');
                }}
              >
                Já tenho conta
              </a>
            </div>
          </fieldset>
        </form>
      </div>
    </section>
  );
}
