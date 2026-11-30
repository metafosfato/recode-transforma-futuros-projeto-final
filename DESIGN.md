# DESIGN.md — Ponte de Aprendizagem

Regras de interface derivadas da avaliação de design, acessibilidade e estresse de dados (`break-ui`, `mobile-native`, `emil-design-eng`, `impeccable`).

## Surfaces

- **Superfícies separadas por borda sutil (`1px solid var(--borda)`) e `border-radius: 0.75rem`, nunca bordas grossas coloridas (`border-top`/`border-left` > 1px) sobre cantos arredondados.**
  Why: bordas grossas em cantos arredondados quebram o contorno e geram poluição visual em cartões e blocos de introdução.
  <!-- 2026-11-30: *inferred* a partir da auditoria e validação do detector -->
- **Recorte assimétrico da imagem hero usa propriedade lógica (`border-start-start-radius`), nunca física (`border-radius: 4.5rem 0 0 0`).**
  Why: garante espelhamento correto em contextos `dir="rtl"`.

## Color

- **Paleta botânica mineral (`--papel`, `--superficie`, `--superficie-2`, `--verde`, `--amarelo`, `--perigo`) em Light e Dark Mode via `color-scheme: light dark` e duplo `<meta name="theme-color">`.**
  Why: evita fundo bege genérico, mantém identidade ligada ao domínio ODS 4 e garante leitura confortável em ambos os temas.
- **Bordas de controles interativos (`input`, `select`, `textarea`, botões) usam sempre `--borda-controle` (>= 3:1 WCAG SC 1.4.11), nunca `--borda` decorativa.**
  Why: campos sobre `--superficie` precisam de contraste de contorno visível para pessoas com baixa visão.
- **Botões `.perigo` e estados `:disabled` usam tokens dedicados (`--perigo-bg`, `--perigo-hover`, `--desabilitado-*`) com contraste >= 4.5:1, nunca `opacity` cega.**
  Why: mensagens de estado como `"Salvando…"` e botões destrutivos precisam permanecer legíveis.

## Typography

- **Sem eyebrow/kicker acima do `<h1>`; o título principal lidera e integra o contexto no parágrafo de apoio.**
  Why: evita padrão genérico de landing pages SaaS e dá peso direto à mensagem.
- **Títulos usam `text-wrap: balance` e `letter-spacing` máximo de `-0.03em`; parágrafos usam `text-wrap: pretty` e `evitarViuva` (`\u00A0`).**
  Why: elimina linhas órfãs e sobreposição em fontes com fallback serifado.
- **Textos dinâmicos de usuário têm `min-width: 0; overflow-wrap: anywhere;` em cartões e `td` (mantendo `th`, `td.acoes` e `td.numerico` em `white-space: nowrap`).**
  Why: impede que strings sem espaço transbordem cartões ou colidam entre colunas da tabela sem espremer cabeçalhos.
- **Números usam `font-variant-numeric: tabular-nums` e `Intl.NumberFormat('pt-BR')`; cortes de texto usam `Intl.Segmenter` por grafema.**
  Why: evita variação visual de largura, formata milhares (`1.000`) e impede corte de emojis ZWJ ao meio.

## Spacing & layout

- **Grades de cartões usam `repeat(auto-fill, minmax(min(100%, 18.5rem), 1fr))`, nunca `auto-fit`.**
  Why: com apenas 1 resultado (`?data=one`), `auto-fit` estica o cartão pela largura inteira da página.
- **Abaixo de `47rem`, tabelas `.tabela` viram cartões empilhados via `data-rotulo` sem rolagem horizontal.**
  Why: preserva botões `Editar` e `Excluir` visíveis em telas de `320px`–`390px`.
- **Coleções acima de `24` cartões (`Catalogo`) ou `25` linhas (`Gestao`) carregam em lotes incrementais ("Mostrar mais").**
  Why: evita travamentos ao renderizar 1.000+ nós no DOM de uma só vez.

## Motion

- **Curva padrão de feedback é `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` em `150ms`; `:active` aplica `scale(0.97)` apenas em botões habilitados.**
  Why: entrega resposta tátil imediata sem atrasos de `ease-in` ou animações longas.
- **`@media (prefers-reduced-motion: reduce)` remove `scroll-behavior` e `transform`, mantendo transições suaves de cor/estado.**
  Why: respeita sensibilidade vestibular sem eliminar feedback visual de mudança de estado.

## Interaction

- **Todo `:hover` vive dentro de `@media (hover: hover) and (pointer: fine)` e controles usam `touch-action: manipulation`, `user-select: none` e altura mínima `2.75rem` (44px).**
  Why: evita sticky hover e atraso de clique no celular e assegura alvo confortável para toque.
- **Modais inline (`Editor`, `.confirmacao`) movem foco ao abrir, fecham com `Escape` restaurando o foco ao gatilho e anunciam resultados em `role="status"`/`role="alert"` com erros fora do `<label>`.**
  Why: mantém navegação previsível por teclado e leitor de tela sem duplicação de leitura.
