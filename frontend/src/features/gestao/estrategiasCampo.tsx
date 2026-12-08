import type { ChangeEvent, ReactNode } from 'react';
import { hojeSaoPaulo, padraoEmail } from '../../shared/formatadores/texto';
import type { DadosGestao, RegistroGestao } from './gestao.types';
import type { UsuarioAutenticado } from '../../shared/types/sessao';
import { obterValorCampo } from './configRecursos';
import type { CampoConfig } from './configRecursos';

type TipoValidacao = 'email' | 'number' | 'date' | 'fonte' | 'text';
type ValidadorTipo = (campo: CampoConfig, valor: string) => string;

const ESTRATEGIAS_VALIDACAO = new Map<TipoValidacao, ValidadorTipo>([
  [
    'email',
    (_campo, valor) => (
      padraoEmail.test(valor) ? '' : 'Informe um e-mail institucional válido.'
    ),
  ],
  [
    'number',
    (campo, valor) => {
      if (!/^\d+$/.test(valor)) {
        return 'Informe um número inteiro sem casas decimais.';
      }
      const numero = Number(valor);
      if (!Number.isFinite(numero) || !Number.isInteger(numero)) {
        return 'Informe um número inteiro sem casas decimais.';
      }
      if (campo.min !== undefined && campo.max !== undefined && (numero < campo.min || numero > campo.max)) {
        return `${campo.rotulo} deve ficar entre ${campo.min} e ${campo.max}.`;
      }
      return '';
    },
  ],
  [
    'date',
    (_campo, valor) => (
      !/^\d{4}-\d{2}-\d{2}$/.test(valor) || Number.isNaN(Date.parse(`${valor}T00:00:00Z`))
        ? 'Informe uma data válida.'
        : ''
    ),
  ],
  [
    'fonte',
    (campo, valor) => {
      const id = Number(valor);
      return !/^\d+$/.test(valor) || !Number.isInteger(id) || id <= 0
        ? `Selecione ${campo.rotulo.toLocaleLowerCase('pt-BR')}.`
        : '';
    },
  ],
  ['text', () => ''],
]);

function resolverTipoValidacao(campo: CampoConfig): TipoValidacao {
  if (campo.fonte) return 'fonte';
  if (campo.type === 'email' || campo.type === 'number' || campo.type === 'date') {
    return campo.type;
  }
  return 'text';
}

export function validarCampo(
  campo: CampoConfig,
  bruto: FormDataEntryValue | null,
  valoresFormulario: FormData,
): string {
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

  const validador = ESTRATEGIAS_VALIDACAO.get(resolverTipoValidacao(campo));
  return validador ? validador(campo, valor) : '';
}

type TipoControleCampo = 'select' | 'textarea' | 'input';

interface ContextoRenderControle {
  campo: CampoConfig;
  itensSelect: ReadonlyArray<readonly [string | number, string]> | undefined;
  travarOrg: boolean;
  propComuns: {
    id: string;
    name: string;
    required: boolean;
    defaultValue: string | number;
    'aria-invalid': true | undefined;
    'aria-describedby': string | undefined;
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
  };
}

type RenderizadorControle = (ctx: ContextoRenderControle) => ReactNode;

const ESTRATEGIAS_CONTROLE = new Map<TipoControleCampo, RenderizadorControle>([
  [
    'select',
    ({ itensSelect, travarOrg, propComuns }) => (
      <select {...propComuns} disabled={travarOrg}>
        <option value="">Selecione</option>
        {itensSelect?.map(([value, nome]) => (
          <option key={value} value={value}>{nome}</option>
        ))}
      </select>
    ),
  ],
  [
    'textarea',
    ({ campo, propComuns }) => (
      <textarea
        {...propComuns}
        maxLength={campo.maxLength}
        placeholder={campo.placeholder}
        rows={4}
      />
    ),
  ],
  [
    'input',
    ({ campo, propComuns }) => {
      const tipoInput = campo.type ?? 'text';
      return (
        <input
          {...propComuns}
          type={tipoInput}
          maxLength={campo.maxLength}
          min={campo.min}
          max={campo.max}
          placeholder={campo.placeholder}
          step={tipoInput === 'number' ? 1 : undefined}
          inputMode={tipoInput === 'number' ? 'numeric' : undefined}
          autoCapitalize={tipoInput === 'email' ? 'none' : undefined}
          autoCorrect={tipoInput === 'email' ? 'off' : undefined}
        />
      );
    },
  ],
]);

export interface CampoProps {
  campo: CampoConfig;
  atual: Partial<RegistroGestao>;
  dados: DadosGestao;
  erro?: string;
  inicioValor: string;
  modalidadeValor: string;
  usuario: UsuarioAutenticado | null;
  onInicioChange: (valor: string) => void;
  onModalidadeChange: (valor: string) => void;
  onLimparErro: (campoId: string) => void;
}

export function Campo({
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
}: CampoProps) {
  const { id, rotulo, fonte, texto, opcoes, type = 'text', required = true, apenasLeituraOrg } = campo;
  const inputId = `campo-${id}`;
  const erroId = `erro-${id}`;
  const hoje = hojeSaoPaulo();
  const inicioPassado = id === 'inicio' && Boolean(inicioValor) && inicioValor < hoje;
  const precisaLocal = id === 'localAula' && (modalidadeValor === 'PRESENCIAL' || modalidadeValor === 'HIBRIDA');

  if (apenasLeituraOrg && usuario?.papel !== 'ADMIN') {
    return null;
  }

  const valorAtualBruto = obterValorCampo(atual, id);
  const valorPadrao: string | number = id === 'organizacaoId' && usuario?.papel === 'ORGANIZACAO'
    ? (usuario.organizacaoId ?? '')
    : id === 'status' && !atual.id
      ? (opcoes?.[0]?.[0] ?? '')
      : (typeof valorAtualBruto === 'string' || typeof valorAtualBruto === 'number' ? valorAtualBruto : '');

  const descritores = [
    ...(id === 'inicio' ? ['dica-inicio'] : []),
    ...(id === 'localAula' ? ['dica-localAula'] : []),
    ...(erro ? [erroId] : []),
  ].join(' ') || undefined;

  let itensSelect: ReadonlyArray<readonly [string | number, string]> | undefined = opcoes;
  if (fonte) {
    itensSelect = dados[fonte].map(item => {
      if (id === 'formacaoId' && 'organizacaoId' in item && 'titulo' in item) {
        const org = dados.organizacoes.find(o => o.id === item.organizacaoId);
        return [item.id, org ? `${item.titulo} — ${org.nome}` : item.titulo] as const;
      }
      const rotuloItem = texto
        ? String((item as unknown as Record<string, unknown>)[texto] ?? '')
        : String(item.id);
      return [item.id, rotuloItem] as const;
    });
  }

  const tipoControle: TipoControleCampo = itensSelect
    ? 'select'
    : type === 'textarea'
      ? 'textarea'
      : 'input';

  const renderizador = ESTRATEGIAS_CONTROLE.get(tipoControle);

  return (
    <div className="campo-formulario">
      <label htmlFor={inputId}>{rotulo}</label>
      {renderizador?.({
        campo,
        itensSelect,
        travarOrg: id === 'organizacaoId' && usuario?.papel === 'ORGANIZACAO',
        propComuns: {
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
        },
      })}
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
