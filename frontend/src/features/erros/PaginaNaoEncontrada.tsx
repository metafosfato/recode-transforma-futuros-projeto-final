export interface PaginaNaoEncontradaProps {
  podeVoltar: boolean;
  aoNavegar: (destino: string) => void;
  aoVoltar: () => void;
}

export function PaginaNaoEncontrada({ podeVoltar, aoNavegar, aoVoltar }: PaginaNaoEncontradaProps) {
  return (
    <section className="limite destaque pagina-404" aria-labelledby="titulo-404">
      <div className="destaque-texto pagina-404-texto">
        <h1 id="titulo-404" className="pagina-404-titulo">
          <svg
            className="marca-404"
            viewBox="0 0 330 120"
            aria-hidden="true"
            focusable="false"
          >
            <defs>
              <clipPath id="corte-404-topo">
                <polygon points="0,0 330,0 330,36 0,78" />
              </clipPath>
              <clipPath id="corte-404-base">
                <polygon points="0,83.5 330,41.5 330,120 0,120" />
              </clipPath>
            </defs>
            <g clipPath="url(#corte-404-topo)" transform="translate(-2 -1.5)">
              <text
                x="6"
                y="102"
                fontFamily="var(--titulos)"
                fontWeight="800"
                fontSize="114"
                letterSpacing="-3"
                fill="currentColor"
              >
                404
              </text>
            </g>
            <g clipPath="url(#corte-404-base)" transform="translate(2 1.5)">
              <text
                x="6"
                y="102"
                fontFamily="var(--titulos)"
                fontWeight="800"
                fontSize="114"
                letterSpacing="-3"
                fill="currentColor"
              >
                404
              </text>
            </g>
          </svg>
          Ops! Esta ponte não leva a lugar nenhum.
        </h1>

        <p className="pagina-404-apoio">
          {'Parece que o caminho que você estava procurando foi removido ou nunca existiu. Não se preocupe, você não está\u00A0perdido!'}
        </p>

        <div className="botoes pagina-404-acoes">
          <a
            className="botao destaque-cta"
            href="/"
            onClick={event => {
              event.preventDefault();
              aoNavegar('/');
            }}
          >
            <svg
              aria-hidden="true"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M19 12H5" />
              <path d="m12 19-7-7 7-7" />
            </svg>
            Ir para a Home
          </a>
          <button
            type="button"
            className="botao-fantasma-claro"
            onClick={() => {
              if (podeVoltar) {
                aoVoltar();
              } else {
                aoNavegar('/');
              }
            }}
          >
            Voltar
          </button>
        </div>
      </div>

      <picture className="pagina-404-quadro">
        <source srcSet="/ponte-404.jpg" media="(prefers-reduced-motion: reduce)" />
        <img
          className="destaque-foto pagina-404-foto"
          src="/ponte-404.gif"
          alt="Viajante com lanterna diante de uma ponte de pedra interrompida sobre um vale iluminado"
          width="640"
          height="360"
          decoding="async"
        />
      </picture>
    </section>
  );
}
