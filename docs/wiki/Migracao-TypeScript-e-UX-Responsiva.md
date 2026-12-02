# Migração TypeScript e UX Responsiva

Voltar para a [Home da Wiki](Home.md) · Ver [Arquitetura e Padrões](Arquitetura-e-Padroes.md) · [DESIGN.md](../../DESIGN.md) · [Revisão](../revisao.md)

## Migração integral para TypeScript estrito (`5.9.3`)

Todo o código-fonte do frontend (`React 19.3.1` + `Vite 8.4.0`) foi migrado para `.ts` e `.tsx` sob configuração estrita (`strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`), eliminando acessos não verificados a índices e contratos implícitos entre API e interface:

- **`shared/`:** contratos de domínio (`dominio.ts`), cliente HTTP (`httpClient.ts`), formatação (`texto.ts` com `Intl.Segmenter` e `Intl.NumberFormat('pt-BR')`) e componente `DialogoModal.tsx`.
- **`features/`:** módulos independentes para `catalogo/`, `gestao/` (FSM em `gestaoReducer.ts` + registro de campos por `Map` O(1)), `auth/`, `inscricoes/` e `erros/` (`PaginaNaoEncontrada.tsx`).
- **`styles/`:** folhas separadas (`tokens.css`, `base.css`, `catalogo.css`, `gestao.css`, `auth.css`) preservando rigorosamente os tokens de cor, tipografia e interação de [DESIGN.md](../../DESIGN.md).
- **`dev/`:** `devFixtures.ts` carregado estritamente atrás de `import.meta.env.DEV`; o build de produção (`npm run build`) não inclui fixtures nem o toggle `?data=worst|empty|one|huge`.

## Fontes locais e Nginx endurecido

- As famílias **Bricolage Grotesque** (`400`, `600`, `700`) e **DM Sans** (`400`, `500`, `700`) são auto-hospedadas via `@fontsource/*`, removendo dependências externas de rede para Google Fonts em `frontend/index.html`.
- A imagem web usa `nginxinc/nginx-unprivileged:alpine` com compressão `gzip`, cache imutável em `/assets/`, repasse de `X-Forwarded-For`/`X-Forwarded-Proto` em `/api/` e cabeçalhos de segurança (`Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).

## Resiliência de rede, estado e formulários

- **Compatibilidade sem `AbortSignal.any` / `AbortSignal.timeout`:** `httpClient.ts` combina timeout e sinal externo manualmente com `new AbortController()`, `setTimeout` e `addEventListener('abort', ..., { once: true })` (com limpeza no `finally`), garantindo suporte em Safari 16.4–17.3 e Firefox 114–123, preservando CSRF, `credentials: 'same-origin'`, leitura de `Retry-After` e mapeamento de `erro.campos`.
- **Sem duplicação após falha de `GET` pós-mutação:** após `POST` (`201`), `PUT` (`204`), `PATCH` (`204`) ou `DELETE` (`204`) confirmados, o estado local é atualizado imediatamente e o modal/confirmação fecha (`SALVAMENTO_CONCLUIDO` / `EXCLUSAO_CONCLUIDA`). Se um `GET` complementar de sincronização falhar, a linha excluída não reaparece nem o usuário é induzido a reenviar `POST`/`PUT`: exibe-se apenas um aviso com botão **"Atualizar lista"** que repete somente o `GET`.
- **Paginação determinística e `popstate`:** os filtros `q`, `area` e `modalidade` sincronizam com a URL e respondem ao histórico do navegador (`popstate`). A busca textual usa debounce de `200ms`, cancela paginação em voo ao mudar filtros, mantém `paginaCarregada` inalterada em caso de erro (permitindo tentar a mesma `paginaCarregada + 1`) e desabilita/oculta **"Mostrar mais turmas"** enquanto o filtro digitado difere do carregado.
- **Validação estrita de inteiros:** campos `cargaHoraria` e `vagas` usam `step={1}`, `inputMode="numeric"` e verificação `/^\d+$/` + `Number.isInteger` antes do envio HTTP, rejeitando frações como `12.5` ou `24.5` com a mensagem `"Informe um número inteiro sem casas decimais."`.

## Responsividade (`320px` a `1280px`)

- **Grades adaptáveis:** `.grade-ofertas` usa `repeat(auto-fill, minmax(min(100%, 18.5rem), 1fr))` (nunca `auto-fit`), evitando esticar cartões isolados em telas largas.
- **Tabelas em cartões no mobile:** abaixo de `47rem`, `.tabela` transforma linhas em cartões empilhados com `data-rotulo`, mantendo ações (`Editar`, `Excluir`) acessíveis em `320px` sem rolagem horizontal.
- **Proteção contra estresse de texto e volume:** strings longas sem espaços usam `min-width: 0; overflow-wrap: anywhere;` enquanto `th`, `td.numerico` e `td.acoes` permanecem em `white-space: nowrap`. Coleções grandes carregam em lotes incrementais acima de `24` cartões ou `25` linhas.

## Critérios WCAG 2.2 AA implementados e medidos

| Critério / Mecanismo | Implementação e medição verificada |
| --- | --- |
| Contraste no botão primário (SC 1.4.3) | Tema claro: `#1b4d3b` (fundo) / `#fbfdfb` (texto) -> **9,46:1 (~9,5:1)** (>= 4.5:1). Tema escuro: `#6ad0a6` (fundo) / `#0c2018` (texto) -> **9,05:1 (~9,1:1)** (>= 4.5:1) |
| Contraste em ações destrutivas, desabilitados e bordas | `.perigo` (`#8c2d1f`/`#fbfdfb` claro e `#b33022`/`#fffdf7` escuro >= 4.5:1); estados `:disabled` com tokens dedicados (sem `opacity` cega); `--borda-controle` >= 3:1 (SC 1.4.11) |
| Alvos de toque e zoom (SC 2.5.8 / 1.4.4) | Altura mínima de `44px` (`2.75rem`) nos controles, `touch-action: manipulation`, `:hover` estritamente dentro de `@media (hover: hover) and (pointer: fine)` e `viewport` sem `user-scalable=no` |
| WAI-ARIA APG Tabs por teclado (SC 2.1.1 / 4.1.2) | Painel de gestão com `role="tablist"`, `role="tab"`, `role="tabpanel"`, `tabIndex` alternante e navegação por `ArrowRight`, `ArrowLeft`, `Home` e `End` movendo o foco |
| Restauração de foco e anúncios (SC 2.4.3 / 4.1.3) | Modais movem foco ao abrir e restauram ao fechar com `Escape`; após exclusão de item, o foco move para `statusRef` ou `novoBotaoRef` (nunca `document.body`). Erros de campo ficam fora do `<label>` e feedbacks usam `role="status"` / `role="alert"` |
| Redução de movimento (SC 2.3.3) | `@media (prefers-reduced-motion: reduce)` remove `scroll-behavior` e `transform`, preservando transições suaves de cor/estado e quadro estático na página 404 |

> **Recomendação complementar:** os testes automatizados em `Vitest 5.1.2` + Testing Library, os guardrails de `testes/frontend.test.mjs` e o detector de UI (`impeccable detect`) validam semântica ARIA, tokens de contraste, foco e navegação por teclado em ambiente simulado/estático. **A validação manual com leitores de tela reais (NVDA no Windows e VoiceOver no macOS/iOS) permanece recomendada como etapa complementar.**

## Como executar e validar

```sh
# Verificação de tipos, testes unitários/componentes (Vitest 5.1.2) e build de produção
cd frontend && npm ci && npm run typecheck && npm test && npm run build

# Guardrails estáticos no código e no bundle de produção + suíte E2E (a partir da raiz)
node --test testes/catalogo.test.mjs testes/seguranca.test.mjs testes/frontend.test.mjs
```

Consulte também a [Home da Wiki](Home.md) e a [Revisão](../revisao.md).
