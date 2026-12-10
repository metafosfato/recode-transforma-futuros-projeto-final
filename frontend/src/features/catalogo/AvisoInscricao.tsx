import { useEffect, useRef } from 'react';
import type { ResultadoInscricao } from './catalogo.types';

const DESTINO_INSCRICOES = '/minhas-inscricoes';

interface AvisoInscricaoProps {
  resultado: ResultadoInscricao | null;
  aoNavegar: (destino: string) => void;
}

export function AvisoInscricao({ resultado, aoNavegar }: AvisoInscricaoProps) {
  const linkRef = useRef<HTMLAnchorElement>(null);
  const confirmada = resultado?.tipo === 'confirmada';

  useEffect(() => {
    if (resultado?.tipo === 'confirmada' && resultado.moverFoco) {
      linkRef.current?.focus();
    }
  }, [resultado]);

  return (
    <>
      <div className={confirmada ? 'aviso aviso-inscricao' : undefined}>
        <div role="status">
          {confirmada && (
            <>
              <svg aria-hidden="true" viewBox="0 0 16 16" fill="none">
                <path d="M3 8l3 3 7-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Inscrição confirmada!
            </>
          )}
        </div>
        {confirmada && (
          <a
            ref={linkRef}
            href={DESTINO_INSCRICOES}
            onClick={e => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              aoNavegar(DESTINO_INSCRICOES);
            }}
          >
            Ver minhas inscrições
          </a>
        )}
      </div>
      {resultado?.tipo === 'erro' && <p className="aviso erro" role="alert">{resultado.mensagem}</p>}
    </>
  );
}
