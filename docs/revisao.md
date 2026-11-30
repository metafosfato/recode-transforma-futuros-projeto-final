# Revisão do projeto final

| Critério da Recode | Evidência |
| --- | --- |
| Problema, público e impacto | O catálogo reúne ofertas dispersas de formação gratuita. Ele foi projetado para adultos e organizações que oferecem cursos. O README descreve o impacto esperado e duas formas de acompanhá-lo em um piloto. |
| Alinhamento a pelo menos um ODS | ODS 4 — Educação de Qualidade, com foco no acesso aberto de adultos à formação sem barreira de login para consulta. |
| MySQL estruturado | As migrações em `backend/src/main/resources/db/migration` criam cinco tabelas de negócio ligadas por chaves estrangeiras, `UNIQUE` e constraints `CHECK`, além das tabelas de sessão. A carga do perfil local `demo` usa registros fictícios e contas de demonstração com hash BCrypt. |
| Backend Java e API funcional | A API Spring Boot expõe catálogo público paginado, autenticação por sessão (`HttpOnly` + `SameSite=Lax`), controle de acesso por papel (`ALUNO`, `ORGANIZACAO`, `ADMIN`), três CRUDs protegidos e inscrição transacional com `SELECT ... FOR UPDATE`. |
| Três CRUDs completos no frontend | O painel React permite criar, listar, editar e excluir organizações, formações e turmas (com moderação de organizações pelo admin, escopo por organização e lista de inscritos por turma). |
| Componentização em React | Catálogo, detalhe da turma, autenticação, minhas inscrições, gestão, cartões, formulário e campos têm componentes próprios. |

## Verificação local

- O frontend compilou com Vite (`npm run build`) e o backend compilou e empacotou com Maven e Java 21 dentro do Docker.
- `node --test testes/frontend.test.mjs` validou regras CSS mobile-native, `viewport`, `Intl.Segmenter`, `Intl.NumberFormat('pt-BR')` e ausência de código/fixtures dev-only no bundle de produção.
- `node --test testes/catalogo.test.mjs` rodou via Nginx, Spring Boot e MySQL: validou `/api/catalogo` público (incluindo busca sem acentos), bloqueio `401` para escrita anônima, isolamento `403` entre organizações, os três ciclos CRUD como `ADMIN`, validação condicional de `localAula`, aprovação de organização pendente e inscrição/cancelamento transacional como `ALUNO` com atualização de vagas e limpeza final para `3` organizações, `4` formações e `4` turmas.
- Na preparação do preview, o teste de integração também validou CSRF e logout. Em bancos MySQL isolados, o Flyway preservou registros dos dois esquemas anteriores e criou o esquema de homologação sem a carga fictícia. A sessão e a inscrição continuaram acessíveis após reiniciar a API.
