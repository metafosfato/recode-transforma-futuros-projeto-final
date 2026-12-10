# Ponte de Aprendizagem

<p align="center">
  <img src="docs/imagens/ponte-aprendizagem.gif" alt="Animação de dois livros na apresentação da Ponte de Aprendizagem" width="560">
</p>

A Ponte de Aprendizagem reúne formações gratuitas para pessoas com 18 anos ou mais. Estudantes encontram turmas por tema, cidade ou modalidade e podem se inscrever sem barreira de login para consulta. Organizações gerenciam ofertas, horários, vagas e listas de inscritos.

Projeto final do programa Transforma Futuros da Recode, alinhado ao **ODS 4 — Educação de Qualidade**. Em um piloto, o impacto pode ser acompanhado pelo tempo que uma pessoa leva para encontrar uma turma e pela proporção de ofertas com informações atualizadas.

## Stack e versões verificadas

| Camada | Tecnologia e versão |
| --- | --- |
| Backend | `Java 21`, `Spring Boot 4.1.3`, `JUnit Jupiter 6.0.3` |
| Banco e migrações | `MySQL 8.4`, `Flyway (V1–V6)` |
| Frontend | `React 19.3.1`, `TypeScript 5.9.3`, `Vite 8.4.0`, `Vitest 5.1.2` |
| Runtime Node (tooling/testes) | `Node.js >= 22 (testado em Node 24 LTS)` |

## Estrutura do repositório

| Caminho | Conteúdo |
| --- | --- |
| `backend/src/main/java/br/com/ponte/` | Pacotes por domínio, contratos em `dto/` de cada pacote e infraestrutura comum em `infraestrutura/`. |
| `backend/src/main/resources/db/` | Migrações do Flyway e dados do perfil de demonstração. |
| `backend/src/test/java/` | Testes Java com a mesma organização de pacotes do código principal. |
| `frontend/src/app/` | Composição da aplicação, rotas, estilos globais e dados de desenvolvimento. |
| `frontend/src/features/` | Telas, lógica e testes de cada funcionalidade. |
| `frontend/src/shared/` | Cliente HTTP, componentes, formatadores e tipos usados por várias funcionalidades. |
| `testes/` | Testes HTTP do sistema e verificações do frontend e seu build. |
| `docs/` | Guias, planos, Wiki local e coleção Postman. |

## Como rodar

Com Docker e Docker Compose instalados, execute na raiz do projeto:

```sh
docker compose up --build -d
```

- Aplicação (proxy Nginx): [http://127.0.0.1:4173](http://127.0.0.1:4173)
- Healthcheck da API: `GET http://127.0.0.1:4173/api/saude` (`200`, `{"status":"UP"}`)

O perfil padrão (`demo`) inicializa contas e ofertas fictícias apenas quando o banco está vazio. Veja as credenciais de demonstração e detalhes de ambiente na [Wiki local](docs/wiki/Home.md).

## Verificação e testes

### Frontend (TypeScript, Vitest e build)

```sh
cd frontend && npm ci && npm run typecheck && npm test && npm run build
```

### Backend (JUnit Jupiter 6.0.3 via Maven no Docker)

```sh
docker run --rm -v "${PWD}/backend:/app" -v ponte-maven-cache:/root/.m2 -w /app maven:3.9-eclipse-temurin-21 mvn -B clean test package
```

### E2E e guardrails na raiz do repositório

Com a stack do `docker compose` em execução em `http://127.0.0.1:4173` (e após gerar `frontend/dist` com `npm run build`):

```sh
node --test testes/catalogo.test.mjs testes/seguranca.test.mjs testes/frontend.test.mjs
```

- `testes/catalogo.test.mjs` e `testes/seguranca.test.mjs` exercitam o HTTP real via Nginx e MySQL em cenários separados de catálogo, CRUDs, inscrições, permissões, moderação e concorrência. Cada cenário prepara os próprios registros temporários quando precisa deles. Rode as suítes com o banco local de demonstração.
- `Vitest` (`cd frontend && npm test`) valida componentes React, máquina de estados (`gestaoReducer`), paginação/filtros e comportamento do cliente HTTP em TypeScript.
- `testes/frontend.test.mjs` valida guardrails estáticos no código-fonte e no bundle de produção (CSS mobile-native, tokens WCAG, fontes locais, `Intl.Segmenter`, remoção de fixtures dev-only).

Para executar apenas os cenários de última vaga, filtre pelo nome:

```sh
node --test --test-name-pattern='última vaga' testes/catalogo.test.mjs testes/seguranca.test.mjs
```

## API no Postman

Importe a [coleção da API](docs/ponte-api.postman_collection.json) no Postman e siga as instruções da coleção para autenticar e testar os endpoints no ambiente local.

## Documentação e Wiki do projeto

- [Wiki local — Home](docs/wiki/Home.md)
- [Arquitetura e Padrões](docs/wiki/Arquitetura-e-Padroes.md)
- [Migração TypeScript e UX Responsiva](docs/wiki/Migracao-TypeScript-e-UX-Responsiva.md)
- [Revisão dos requisitos da Recode](docs/revisao.md)
- [Diretrizes de interface (DESIGN.md)](DESIGN.md)

Foto da aplicação por [Kampus Production, Pexels](https://www.pexels.com/photo/elderly-using-laptop-in-class-7983557/).
