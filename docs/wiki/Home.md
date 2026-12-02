# Wiki — Ponte de Aprendizagem

Documentação técnica da **Ponte de Aprendizagem**, catálogo aberto de formações gratuitas para adultos (18+) alinhado ao **ODS 4 — Educação de Qualidade**.

## Mapa da documentação

| Documento | Conteúdo |
| --- | --- |
| [Arquitetura e Padrões](Arquitetura-e-Padroes.md) | Fatias verticais no backend, Flyway (`V1–V6`), Nginx proxy, segurança, concorrência e pirâmide de testes |
| [Migração TypeScript e UX Responsiva](Migracao-TypeScript-e-UX-Responsiva.md) | Migração para TypeScript estrito, FSM, paginação/URL, fontes locais, responsividade e critérios WCAG 2.2 AA |
| [Revisão dos requisitos](../revisao.md) | Evidências frente aos critérios da Recode e roteiro completo de verificação |
| [Coleção Postman](../ponte-api.postman_collection.json) | Coleção importável para testes manuais dos endpoints da API |
| [README principal](../../README.md) | Visão geral, inicialização rápida com Docker Compose e comandos principais |
| [Diretrizes de interface (DESIGN.md)](../../DESIGN.md) | Regras de superfície, cor, tipografia, espaçamento, movimento e interação |

## Stack e versões verificadas

| Componente | Versão verificada |
| --- | --- |
| Linguagem Backend | `Java 21` |
| Framework Backend | `Spring Boot 4.1.3` |
| Testes Backend | `JUnit Jupiter 6.0.3` |
| Banco de dados | `MySQL 8.4` |
| Migrações de esquema | `Flyway (V1–V6)` |
| Biblioteca UI | `React 19.3.1` |
| Tipagem estática | `TypeScript 5.9.3` |
| Empacotador | `Vite 8.4.0` |
| Testes Frontend | `Vitest 5.1.2` |
| Runtime JavaScript | `Node.js >= 22 (testado em Node 24 LTS)` |

## Ambiente local e contas de demonstração

Suba todos os serviços (MySQL 8.4, API Spring Boot e Nginx) a partir da raiz do repositório:

```sh
docker compose up --build -d
```

- Interface web e proxy da API: `http://127.0.0.1:4173`
- Healthcheck da API: `GET http://127.0.0.1:4173/api/saude` -> `200 OK` com `{"status":"UP"}`

Quando o banco é inicializado vazio no perfil `demo` (`V4__dados_demonstracao.sql`), ficam disponíveis as seguintes contas fictícias (senha padrão local: `ponte123`):

| Papel | E-mail | Escopo |
| --- | --- | --- |
| `ADMIN` | `admin@ponte.local` | Modera organizações (`PENDENTE`, `APROVADA`, `SUSPENSA`) e gerencia os 3 CRUDs |
| `ORGANIZACAO` | `horizonte@example.org` | Gerencia formações, turmas e inscritos vinculados ao `Instituto Horizonte` |
| `ALUNO` | `aluno@ponte.local` | Consulta o catálogo, realiza e cancela inscrições |

> Em volumes antigos persistentes, as turmas de demonstração da `V4` podem já ter ultrapassado a data atual. Os testes E2E em `testes/catalogo.test.mjs` criam e removem sua própria organização `APROVADA`, formação acentuada e turma futura (`2030-09-17`), não dependendo das datas da `V4`.

## Resumo dos comandos de verificação

```sh
# 1. Frontend: instalação limpa, typecheck, testes unitários/componentes (Vitest) e build
cd frontend && npm ci && npm run typecheck && npm test && npm run build

# 2. Backend: compilação e testes JUnit Jupiter 6.0.3 via container Maven
docker run --rm -v "${PWD}/backend:/app" -v ponte-maven-cache:/root/.m2 -w /app maven:3.9-eclipse-temurin-21 mvn -B clean test package

# 3. E2E via proxy Nginx + guardrails estáticos (a partir da raiz, com stack ativa)
node --test testes/catalogo.test.mjs testes/seguranca.test.mjs testes/frontend.test.mjs
```
