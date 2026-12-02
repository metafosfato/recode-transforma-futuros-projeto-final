# Revisão do projeto final

Documentação complementar disponível na [Wiki local](wiki/Home.md), incluindo [Arquitetura e Padrões](wiki/Arquitetura-e-Padroes.md) e [Migração TypeScript e UX Responsiva](wiki/Migracao-TypeScript-e-UX-Responsiva.md). Veja também o [README principal](../README.md) e as diretrizes em [DESIGN.md](../DESIGN.md).

## Aderência aos critérios da Recode

| Critério da Recode | Evidência |
| --- | --- |
| Problema, público e impacto | O catálogo reúne ofertas dispersas de formação gratuita para adultos (18+) e organizações parceiras. O [README](../README.md) descreve o impacto esperado e métricas de acompanhamento em piloto. |
| Alinhamento a pelo menos um ODS | **ODS 4 — Educação de Qualidade**, com consulta pública aberta ao catálogo sem exigência de login. |
| MySQL estruturado (`MySQL 8.4`) | As migrações `Flyway (V1–V6)` em `backend/src/main/resources/db/migration` estruturam cinco tabelas de negócio com chaves estrangeiras, `CHECK` constraints, unicidade de e-mail em `organizacoes` (`uk_organizacoes_email` na `V6`) e índices de catálogo/inscrição, além das tabelas de sessão JDBC (`V3`). A carga demo (`V4`) usa registros fictícios com hash BCrypt apenas no perfil `demo` e quando o banco está vazio. |
| Backend Java e API funcional | `Java 21` + `Spring Boot 4.1.3` organizados em fatias verticais (`compartilhado`, `auth`/`seguranca`, `organizacao`, `formacao`, `turma`, `inscricao`, `catalogo`), `SaudeController` (`GET /api/saude`), `ErrosApiAdvice` com `ProblemDetail` RFC 9457 (`mensagem`, `campos` e `Retry-After` no `429`), sessão JDBC (`HttpOnly` + `SameSite=Lax`) revalidada por requisição, CSRF, RBAC (`ALUNO`, `ORGANIZACAO`, `ADMIN`), modo somente leitura em `SUSPENSA` e trava `SELECT ... FOR UPDATE OF t` nas inscrições. |
| Três CRUDs completos no frontend | Painel em `React 19.3.1` + `TypeScript 5.9.3` (`strict: true`) com máquina de estados explícita (`gestaoReducer`) e registro de campos para criar, listar, editar e excluir organizações, formações e turmas, incluindo moderação (`PENDENTE`/`APROVADA`/`SUSPENSA`), tratamento de `401`/`429`, prevenção de reenvio após falha de `GET` pós-mutação e lista de inscritos. |
| Componentização e acessibilidade | Catálogo, detalhe da turma, autenticação, minhas inscrições, gestão, diálogo modal e página 404 separados por domínio em `features/` e `shared/`, atendendo critérios **WCAG 2.2 AA** detalhados abaixo. |

## Versões verificadas da stack

- **Backend:** `Java 21`, `Spring Boot 4.1.3`, `JUnit Jupiter 6.0.3`, `MySQL 8.4`, `Flyway (V1–V6)`.
- **Frontend:** `React 19.3.1`, `TypeScript 5.9.3`, `Vite 8.4.0`, `Vitest 5.1.2`.
- **Ambiente Node.js:** `Node.js >= 22 (testado em Node 24 LTS)`.

## Acessibilidade WCAG 2.2 AA implementada e medida

- **Contraste >= 4.5:1 no botão primário e ações destrutivas:**
  - Tema claro: `#1b4d3b` (fundo) sobre `#fbfdfb` (texto), razão medida de **9,46:1 (~9,5:1)**.
  - Tema escuro: `#6ad0a6` (fundo) sobre `#0c2018` (texto), razão medida de **9,05:1 (~9,1:1)**.
  - Botões `.perigo`, estados `:disabled` com tokens dedicados (sem opacidade cega) e bordas de controle `--borda-controle` (>= 3:1 para WCAG SC 1.4.11).
- **Alvos de toque e interação:** altura mínima de `44px` (`2.75rem`) em controles interativos, `touch-action: manipulation`, `:hover` isolado em `@media (hover: hover) and (pointer: fine)` e ausência de bloqueio de zoom na tag `viewport`.
- **WAI-ARIA APG Tabs completo:** painel de gestão com `role="tablist"`, `role="tab"`, `role="tabpanel"`, `tabIndex` alternante (roving tabindex) e navegação pelas teclas `ArrowRight`, `ArrowLeft`, `Home` e `End` movendo o foco entre abas.
- **Gestão de foco:** abertura e fechamento de modais com restauração de foco no gatilho ao pressionar `Escape`, e foco pós-exclusão direcionado para `statusRef` ou `novoBotaoRef` (nunca perdido para `document.body`).
- **Redução de movimento (`prefers-reduced-motion`):** desabilita `scroll-behavior` e `transform` preservando transições suaves de cor/estado, além de alternativa estática na ilustração 404.
- **Etapa complementar recomendada:** além das verificações automatizadas (Vitest + Testing Library, guardrails estáticos e `impeccable detect`), **a validação manual com leitores de tela (NVDA no Windows e VoiceOver no macOS/iOS) permanece recomendada como etapa complementar**.

## Estratégia de verificação e testes

1. **Backend (JUnit Jupiter 6.0.3):**
   ```sh
   docker run --rm -v "${PWD}/backend:/app" -v ponte-maven-cache:/root/.m2 -w /app maven:3.9-eclipse-temurin-21 mvn -B clean test package
   ```
   Valida limite de taxa, filtro de revalidação de sessão, paginação sem overflow (`page = Integer.MAX_VALUE`), rejeição de frações em campos inteiros (`24.5` -> `400`), prevenção de TOCTOU (`0` linhas -> `404`) e formato `ProblemDetail`.
2. **Frontend (TypeScript, Vitest 5.1.2 e Vite 8.4.0):**
   ```sh
   cd frontend && npm ci && npm run typecheck && npm test && npm run build
   ```
   O `Vitest` testa os componentes React, a FSM de gestão, sincronização de filtros/`popstate`, paginação determinística, navegação por teclado nas abas, foco pós-exclusão e o cliente HTTP sem `AbortSignal.any`.
3. **E2E e guardrails na raiz (`Node.js >= 22`, testado em `Node 24 LTS`):**
   ```sh
   node --test testes/catalogo.test.mjs testes/seguranca.test.mjs testes/frontend.test.mjs
   ```
   - `testes/catalogo.test.mjs` e `testes/seguranca.test.mjs` exercitam HTTP real e persistência pelo proxy Nginx (`http://127.0.0.1:4173`) contra Spring Boot e MySQL — validando `/api/saude`, catálogo público com criação de fixture própria em `2030-09-17` (imune à expiração da `V4`), busca sem acento, frações (`24.5` e `12.5` -> `400`), RBAC, CSRF, os 3 CRUDs, moderação, concorrência (`Promise.all`), escape de `LIKE` e `429` + `Retry-After`.
   - `testes/frontend.test.mjs` valida guardrails estáticos em HTML, CSS, módulos TypeScript e bundle de produção (`frontend/dist`), garantindo exclusão de código dev-only (`?data=worst`).
4. **API manual:** consulte a [coleção Postman](ponte-api.postman_collection.json) para executar requisições autenticadas com renovação de token CSRF.
