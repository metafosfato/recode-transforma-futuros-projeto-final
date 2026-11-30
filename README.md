# Ponte de Aprendizagem

A Ponte de Aprendizagem reúne formações gratuitas para pessoas com 18 anos ou mais. Quem quer estudar pode consultar o catálogo público por tema, cidade e modalidade, criar uma conta de aluno e se inscrever nas turmas com controle real de vagas. Organizações podem cadastrar e atualizar suas ofertas, acompanhar alunos inscritos e manter horários, locais e vagas em um único lugar.

Projeto final do programa Transforma Futuros da Recode, alinhado ao **ODS 4 — Educação de Qualidade**. O impacto esperado é reduzir o tempo necessário para encontrar oportunidades de formação e facilitar a divulgação de ofertas por organizações. Em um piloto, esse impacto pode ser acompanhado pelo tempo para localizar uma turma e pela proporção de ofertas com informações atualizadas.

## Como rodar

Com Docker e Docker Compose instalados, execute o comando abaixo na raiz do projeto.

```sh
docker compose up --build -d
```

Abra [o catálogo local](http://127.0.0.1:4173). A primeira inicialização cria o esquema e carrega dados fictícios. O volume do MySQL mantém os dados entre reinicializações. Use `docker compose down` para parar o ambiente mantendo o volume.

As portas do MySQL e da API ficam na rede do Compose e o endereço da interface é restrito ao loopback (`127.0.0.1`). A configuração `PONTE_PORT` permite escolher outra porta local e `MYSQL_PASSWORD` define a senha usada na primeira inicialização do volume.

## Acesso e papéis de usuário

O catálogo público e os detalhes de turma (`/`, `/turmas/:id`) permanecem abertos sem login. Para se inscrever ou gerenciar ofertas, use **Entrar** ou **Cadastrar** na navegação superior.

| Papel | E-mail de demonstração | Senha | Permissões |
| --- | --- | --- | --- |
| `ADMIN` | `admin@ponte.local` | `ponte123` | Aprova organizações e gerencia todos os cadastros |
| `ORGANIZACAO` | `horizonte@example.org` | `ponte123` | Edita a própria organização, suas formações, turmas e vê inscritos |
| `ALUNO` | `aluno@ponte.local` | `ponte123` | Inscreve-se em turmas abertas, consulta e cancela inscrições |

## O que demonstrar

| Cadastro | Relação | Operações na interface |
| --- | --- | --- |
| Organizações | Responsáveis por formações (moderadas por `status`) | Criar, listar, editar, aprovar/suspender e excluir |
| Formações | Pertencem a uma organização | Criar, listar, editar e excluir |
| Turmas | Pertencem a uma formação (horário, local e vagas) | Criar, listar, editar, ver inscritos e excluir |
| Inscrições | Ligam alunos às turmas com trava de vagas | Inscrever-se, acompanhar em **Minhas inscrições** e cancelar |

Entre como `ADMIN`, crie ou aprove uma organização, vincule uma formação e programe uma turma futura. A turma aparece no catálogo público com vagas disponíveis. Entre como `ALUNO`, realize a inscrição e confirme a redução de vagas e o registro em **Minhas inscrições**. Os vínculos do MySQL impedem a remoção de registros referenciados.

## Estrutura

```mermaid
erDiagram
    ORGANIZACOES ||--o{ FORMACOES : oferece
    ORGANIZACOES ||--o{ USUARIOS : vincula
    FORMACOES ||--o{ TURMAS : programa
    TURMAS ||--o{ INSCRICOES : recebe
    USUARIOS ||--o{ INSCRICOES : realiza
```

- `frontend` usa React 19 e Vite, com rotas de catálogo, detalhes de turma, autenticação, inscrições e gestão. O Nginx entrega a página e encaminha `/api/`.
- `backend` usa Java 21, Spring Boot, Spring Security (sessão via cookie `HttpOnly` + BCrypt) e `JdbcClient` com parâmetros SQL vinculados.
- `db` contém o esquema relacional e os dados demonstrativos do MySQL.

Os endpoints públicos ficam em `/api/catalogo` e `/api/catalogo/{id}`. Autenticação usa `/api/auth/login`, `/api/auth/cadastro`, `/api/auth/logout` e `/api/auth/me`. Os cadastros protegidos usam `/api/organizacoes`, `/api/formacoes` e `/api/turmas`, e as inscrições usam `/api/turmas/{id}/inscricoes`, `/api/inscricoes/{id}` e `/api/minhas-inscricoes`.

## Verificação

Com a aplicação rodando e Node.js instalado, execute:

```sh
node --test testes/catalogo.test.mjs
node --test testes/frontend.test.mjs
```

A verificação de integração passa pelo mesmo proxy usado pelo navegador, valida acesso anônimo, RBAC por papel, os três CRUDs, aprovação de organização e ciclo transacional de inscrição/cancelamento, removendo os registros temporários ao final.

Consulte a [revisão do projeto](docs/revisao.md) para ver a conferência dos requisitos da Recode e os resultados da execução.

Foto por [Kampus Production, Pexels](https://www.pexels.com/photo/elderly-using-laptop-in-class-7983557/).
