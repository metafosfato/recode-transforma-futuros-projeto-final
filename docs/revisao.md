# Revisão do projeto final

| Critério da Recode | Evidência |
| --- | --- |
| Problema, público e impacto | O catálogo reúne ofertas dispersas de formação gratuita. Ele foi projetado para adultos e organizações que oferecem cursos. O README descreve o impacto esperado e duas formas de acompanhá-lo em um piloto. |
| Alinhamento a pelo menos um ODS | ODS 4 — Educação de Qualidade, com foco no acesso aberto de adultos à formação sem barreira de login para consulta. |
| MySQL estruturado | As migrações em `backend/src/main/resources/db/migration` (`V1`–`V3` e `V5`) criam cinco tabelas de negócio ligadas por chaves estrangeiras, `UNIQUE`, constraints `CHECK` e índices dedicados em `inscricoes(turma_id, status)` e `organizacoes(status)`, além das tabelas de sessão. A carga do perfil local `demo` (`V4`) usa registros fictícios e contas de demonstração com hash BCrypt. |
| Backend Java e API funcional | A API Spring Boot expõe catálogo público paginado com escape de `LIKE` e fuso `America/Sao_Paulo`, autenticação por sessão (`HttpOnly` + `SameSite=Lax`) revalidada no banco por requisição, limite de taxa (`429` + `Retry-After`), controle de acesso por papel (`ALUNO`, `ORGANIZACAO`, `ADMIN`) com modo somente leitura para organizações `SUSPENSA`, três CRUDs protegidos e inscrição/exclusão transacional com `SELECT ... FOR UPDATE OF t`. |
| Três CRUDs completos no frontend | O painel React permite criar, listar, editar e excluir organizações, formações e turmas (com moderação de organizações pelo admin, escopo por organização, modo somente leitura em `SUSPENSA`, contagem regressiva em `429`, tratamento de sessão expirada `401` e lista de inscritos por turma). |
| Componentização em React | Catálogo, detalhe da turma, autenticação, minhas inscrições, gestão, cartões, formulário e campos têm componentes próprios. |

## Verificação local

- O frontend compilou com Vite (`npm run build`) e o backend compilou e executou `9` testes unitários JUnit 5 (`LimitadorTaxaAuthTest`, `RevalidacaoSessaoFilterTest`, `CatalogoPublicoControllerTest`) dentro do build Maven com Java 21 no Docker (`0` falhas).
- `node --test testes/frontend.test.mjs` (`5` testes) validou regras CSS mobile-native, `viewport`, `Intl.Segmenter`, `Intl.NumberFormat('pt-BR')`, ausência de código/fixtures dev-only no bundle de produção e guardrails de `Retry-After`, `401`, `SUSPENSA` somente leitura e `America/Sao_Paulo`.
- `node --test testes/catalogo.test.mjs` (`1` teste) rodou via Nginx, Spring Boot e MySQL: validou `/api/catalogo` público (incluindo busca sem acentos), bloqueio `401` para escrita anônima, isolamento `403` entre organizações, os três ciclos CRUD como `ADMIN`, validação condicional de `localAula`, aprovação de organização pendente e inscrição/cancelamento transacional como `ALUNO` com atualização de vagas.
- `node --test testes/seguranca.test.mjs` (`1` teste) rodou contra o mesmo stack e validou rascunhos em `PENDENTE`, bloqueio somente leitura e sem inscritos em `SUSPENSA`, corrida de última vaga e cadastro duplicado concorrente via `Promise.all`, escape de curingas `LIKE` (`%` e `_`) e rate limit no login (`429` com `Retry-After`).
- O banco local permaneceu com a migração Flyway aplicada até `v5` e restaurado para `3` organizações `APROVADA`, `4` formações, `4` turmas, `3` usuários demo e `0` inscrições.
- Na preparação do preview, o teste de integração também validou CSRF e logout. Em bancos MySQL isolados, o Flyway preservou registros dos dois esquemas anteriores e criou o esquema de homologação sem a carga fictícia. A sessão e a inscrição continuaram acessíveis após reiniciar a API.
