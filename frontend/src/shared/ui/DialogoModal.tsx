import { useEffect, useRef } from 'react';
import type { KeyboardEvent, ReactNode, RefObject } from 'react';

export interface DialogoModalProps {
  tituloId: string;
  className?: string;
  role?: 'region' | 'dialog' | 'alertdialog';
  ocupado?: boolean;
  focoInicialRef?: RefObject<HTMLElement | null>;
  aoFechar: () => void;
  children: ReactNode;
}

export function DialogoModal({
  tituloId,
  className = 'confirmacao',
  role = 'region',
  ocupado = false,
  focoInicialRef,
  aoFechar,
  children,
}: DialogoModalProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (focoInicialRef?.current) {
      focoInicialRef.current.focus();
      return;
    }
    const primeiro = containerRef.current?.querySelector<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
    );
    primeiro?.focus();
  }, [focoInicialRef]);

  function aoPressionarTecla(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'Escape' && !ocupado) {
      event.preventDefault();
      aoFechar();
    }
  }

  return (
    <div
      ref={containerRef}
      className={className}
      role={role}
      aria-labelledby={tituloId}
      onKeyDown={aoPressionarTecla}
    >
      {children}
    </div>
  );
}
