# Arquitetura e Padrões

Voltar para a [Home da Wiki](Home.md) · Ver [Migração TypeScript e UX Responsiva](Migracao-TypeScript-e-UX-Responsiva.md) · [Revisão](../revisao.md) · [README](../../README.md)

## Topologia de execução

```text
Navegador (http://127.0.0.1:4173)
   │
   ▼
[web] Nginx (nginxinc/nginx-unprivileged:alpine, porta 8080 -> 4173)
   ├── /assets/*        -> estáticos Vite com cache imutável e gzip
   ├── /                -> SPA React 19.3.1 + fallback index.html
   └── /api/*           -> proxy reverso (X-Forwarded-For / X-Forwarded-Proto)
          │
          ▼
[api] Spring Boot 4.1.3 (Java 21, healthcheck GET /api/saude)
          │
          ▼
[db] MySQL 8.4 (utf8mb4 / utf8mb4_0900_ai_ci, Flyway V1–V6, JDBC Sessions)
```

No `compose.yaml`, o serviço `web` aguarda `api` atingir `service_healthy` (via `GET /api/saude`), enquanto `api` aguarda `db` saudável (`SELECT 1`).

## Backend: Fatias Verticais (`br.com.ponte`)

O backend em `Java 21` + `Spring Boot 4.1.3` adota organização por fatias verticais de domínio, separando transporte HTTP, regras de negócio, mapeamento relacional e contratos de erro:

- **Pacotes de domínio.** `auth`, `organizacao`, `formacao`, `turma`, `inscricao` e `catalogo` reúnem seus controladores, serviços e repositórios. Os contratos ficam em `dto/` dentro do domínio que os define.
- **Infraestrutura.** `infraestrutura.jdbc` reúne utilitários de persistência e `infraestrutura.web` concentra a configuração JSON, o tratamento HTTP de erros e a rota de saúde. `seguranca` contém a configuração e a revalidação de sessão.
- **Persistência explícita:** repositórios com `JdbcClient` e `RowMapper`, sem ORM ocultando SQL, mantendo controle direto sobre `JOIN`, locks pessimistas (`FOR UPDATE`) e paginação.
- **DTOs e sanitização:** `Command` e `Response` records aplicam `.strip()` em construtores compactos para normalizar entradas textuais antes da validação e persistência.
- **Saúde da aplicação:** `SaudeController` expõe `GET /api/saude` liberado com `permitAll()` em `SegurancaConfig`, respondendo `200 OK` com `{"status":"UP"}`.
- **Tratamento uniforme de erros:** `ErrosApiAdvice` (`@RestControllerAdvice` com precedência máxima) emite `ProblemDetail` (RFC 9457) sempre enriquecido com `"mensagem"` e `"campos"` (`Map<String, String>`), além do cabeçalho `Retry-After` em respostas `429 Too Many Requests`.

## Banco de dados e migrações Flyway (`V1–V6`)

| Migração | Responsabilidade |
| --- | --- |
| `V1__catalogo_inicial.sql` | Cria `organizacoes`, `formacoes` e `turmas` com chaves estrangeiras e `CHECK` de carga horária (`1..1000`), modalidade e vagas (`1..500`) |
| `V2__usuarios_e_inscricoes.sql` | Adiciona `telefone`/`status` em `organizacoes`, `horario`/`local_aula`/`status` em `turmas`, cria `usuarios` (`ALUNO`, `ORGANIZACAO`, `ADMIN`) e `inscricoes` com chave única `(turma_id, usuario_id)` |
| `V3__sessoes_jdbc.sql` | Cria `SPRING_SESSION` e `SPRING_SESSION_ATTRIBUTES` para sessões persistidas em banco |
| `V4__dados_demonstracao.sql` | Dados fictícios do perfil `demo` (inseridos apenas quando `organizacoes` e `usuarios` estão vazios) |
| `V5__indices_catalogo_e_inscricoes.sql` | Índices `idx_inscricoes_turma_status` e `idx_organizacoes_status` |
| `V6__unicidade_email_e_indices_catalogo.sql` | Normaliza eventuais e-mails duplicados legados, impõe `CONSTRAINT uk_organizacoes_email UNIQUE (email)` e cria `idx_formacoes_organizacao`, `idx_turmas_formacao` e `idx_turmas_catalogo_modalidade` |

- **Volumes legados:** `SPRING_FLYWAY_BASELINE_ON_MIGRATE` (`true` no `compose.yaml`) e `SPRING_FLYWAY_BASELINE_VERSION` (`1`) permitem migrar volumes MySQL pré-existentes sem perda de dados.
- **Busca sem acentos:** o MySQL sobe com `--character-set-server=utf8mb4` e `--collation-server=utf8mb4_0900_ai_ci`, permitindo que `GET /api/catalogo?q=informatica` encontre títulos acentuados como `Informática aplicada`. Os curingas `%` e `_` recebem escape antes do `LIKE`.

## Segurança, integridade e correções de robustez

- **Sessão e CSRF:** cookies `HttpOnly` e `SameSite=Lax` respaldados no MySQL via `SPRING_SESSION`. O `RevalidacaoSessaoFilter` revalida papel, vínculo de organização e flag `ativo` no banco a cada requisição autenticada. Toda escrita (`POST`, `PUT`, `PATCH`, `DELETE`) exige token CSRF obtido em `GET /api/auth/csrf`.
- **RBAC e moderação:**
  - `ADMIN` cria/modera organizações (`PENDENTE`, `APROVADA`, `SUSPENSA`) e opera os três CRUDs.
  - `ORGANIZACAO` visualiza e edita apenas recursos da própria organização; organizações `PENDENTE` gerenciam rascunhos fora do catálogo público; organizações `SUSPENSA` ficam em modo estritamente somente leitura (`403` em escritas e consulta de inscritos).
  - `ALUNO` inscreve-se e cancela inscrições com trava transacional `SELECT ... FOR UPDATE OF t`.
- **Rejeição de frações em inteiros:** `ACCEPT_FLOAT_AS_INT` desabilitado no Jackson do Spring Boot 4.1 garante que payloads como `{"vagas": 24.5}` ou `{"cargaHoraria": 12.5}` retornem `400 Bad Request` em vez de truncar silenciosamente.
- **Eliminação de TOCTOU e conflito de e-mail:** operações `UPDATE`, `PATCH` e `DELETE` verificam a contagem de linhas afetadas (`0` linhas -> `404 Not Found`), e violações de `uk_organizacoes_email` (`DuplicateKeyException`) retornam `409 Conflict` com `campos.email`.
- **Paginação sem overflow:** o cálculo de deslocamento no catálogo público usa `long offset = (long) pagina * tamanho;` e devolve lista vazia quando `total == 0 || offset >= total`, evitando overflow de `int` mesmo com `page = Integer.MAX_VALUE`.
- **Rate limiting:** tentativas repetidas no login/cadastro acionam `429 Too Many Requests` com cabeçalho `Retry-After`.

## Arquitetura do Frontend e separação de testes

No frontend (`React 19.3.1`, `TypeScript 5.9.3`, `Vite 8.4.0`), o código foi estruturado em camadas explícitas:

- `app/` reúne o componente raiz, as rotas e os estilos globais. As fixtures `?data=worst|empty|one|huge` ficam em `app/dev/` e carregam apenas com `import.meta.env.DEV`.
- `shared/` reúne tipos compartilhados de sessão, ofertas e inscrições, o cliente HTTP, formatadores e o diálogo modal.
- `features/` agrupa código e testes por funcionalidade. Catálogo e gestão mantêm seus tipos locais junto aos respectivos módulos.

### O que cada camada de teste valida

| Camada | Comando | Escopo exato |
| --- | --- | --- |
| Unitários/Web Backend (`JUnit Jupiter 6.0.3`) | `mvn -B clean test package` (via container Maven + Java 21) | Limitador de taxa, filtro de sessão, paginação `Integer.MAX_VALUE`, frações `24.5` -> `400`, TOCTOU `404` e `ProblemDetail` |
| Unitários/Componentes Frontend (`Vitest 5.1.2`) | `cd frontend && npm ci && npm run typecheck && npm test && npm run build` | Máquina de estados (`gestaoReducer`), falha de `GET` pós-mutação sem duplicar `POST`/`PUT`, paginação e `popstate`, frações na UI, WAI-ARIA Tabs por teclado, foco pós-exclusão e ausência de `AbortSignal.any` |
| Guardrails estáticos (`node:test`) | `node --test testes/frontend.test.mjs` | Regras CSS mobile-native, `:hover` protegido, tokens de contraste, fontes locais, `viewport`, `Intl.Segmenter` e limpeza do bundle `frontend/dist` |
| E2E HTTP + Persistência (`node:test`) | `node --test testes/catalogo.test.mjs testes/seguranca.test.mjs` | Exercitam o sistema real pelo proxy Nginx (`http://127.0.0.1:4173`) contra Spring Boot e MySQL (`GET /api/saude`, catálogo público com criação de fixture própria em `2030-09-17`, busca sem acento, CRUDs, CSRF, RBAC, frações, corrida `Promise.all`, escape de `LIKE` e `429`) |

Para testes manuais exploratórios na API, utilize a [coleção Postman](../ponte-api.postman_collection.json).
