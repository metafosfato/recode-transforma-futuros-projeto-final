import type { ModoDevFixture } from '../shared/types/dominio';

export const ESTADOS_DEV: ReadonlyArray<readonly [ModoDevFixture, string]> = [
  ['demo', 'Demo'],
  ['worst', 'Worst case'],
  ['empty', 'Empty'],
  ['one', 'One'],
  ['huge', '1,000 rows'],
];

export function ehModoDevValido(valor: string | null): valor is ModoDevFixture {
  return ESTADOS_DEV.some(([chave]) => chave === valor);
}

interface SeletorFixtureDevProps {
  modo: ModoDevFixture;
  aoTrocar: (proximo: ModoDevFixture) => void;
}

export function SeletorFixtureDev({ modo, aoTrocar }: SeletorFixtureDevProps) {
  return (
    <div
      role="group"
      aria-label="Dataset de teste dev"
      style={{
        position: 'fixed',
        bottom: '12px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 9999,
        display: 'inline-flex',
        flexWrap: 'wrap',
        gap: '4px',
        padding: '4px',
        borderRadius: '999px',
        background: '#e4e4e7',
        border: '1px solid #d4d4d8',
        boxShadow: '0 4px 14px rgba(0, 0, 0, 0.16)',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '12px',
        maxWidth: 'calc(100vw - 16px)',
      }}
    >
      {ESTADOS_DEV.map(([chave, rotulo]) => {
        const ativo = modo === chave;
        return (
          <button
            key={chave}
            type="button"
            aria-pressed={ativo}
            onClick={() => aoTrocar(chave)}
            style={{
              minHeight: '28px',
              padding: '4px 10px',
              border: 0,
              borderRadius: '999px',
              background: ativo ? '#ffffff' : 'transparent',
              color: ativo ? '#18181b' : '#52525b',
              fontWeight: ativo ? 700 : 500,
              fontSize: '12px',
              lineHeight: 1.2,
              cursor: 'pointer',
              boxShadow: ativo ? '0 1px 2px rgba(0,0,0,0.12)' : 'none',
            }}
          >
            {rotulo}
          </button>
        );
      })}
    </div>
  );
}
