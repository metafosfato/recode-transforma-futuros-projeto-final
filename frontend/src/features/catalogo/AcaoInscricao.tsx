import { hojeSaoPaulo } from '../../shared/formatadores/texto';
import type { ItemCatalogo, SolicitarInscricao } from './catalogo.types';
import type { UsuarioAutenticado } from '../../shared/types/sessao';

export interface AcaoInscricaoProps {
  item: ItemCatalogo;
  usuario: UsuarioAutenticado | null;
  ocupado: boolean;
  aoInscrever: SolicitarInscricao;
  aoNavegar: (destino: string) => void;
}

export function AcaoInscricao({ item, usuario, ocupado, aoInscrever, aoNavegar }: AcaoInscricaoProps) {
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
        disabled={ocupado}
        onClick={e => void aoInscrever(item.id, e.currentTarget)}
      >
        {ocupado ? 'Inscrevendo…' : 'Inscrever-se'}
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
