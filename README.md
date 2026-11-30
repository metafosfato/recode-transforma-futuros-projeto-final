# Ponte de Aprendizagem

A Ponte de Aprendizagem reúne formações gratuitas para pessoas com 18 anos ou mais. Quem quer estudar pode consultar o catálogo público por tema, cidade e modalidade, criar uma conta de aluno e se inscrever nas turmas com controle real de vagas. Organizações podem cadastrar e atualizar suas ofertas, acompanhar alunos inscritos e manter horários, locais e vagas em um único lugar.

Projeto final do programa Transforma Futuros da Recode, alinhado ao **ODS 4 — Educação de Qualidade**. O impacto esperado é reduzir o tempo necessário para encontrar oportunidades de formação e facilitar a divulgação de ofertas por organizações. Em um piloto, esse impacto pode ser acompanhado pelo tempo para localizar uma turma e pela proporção de ofertas com informações atualizadas.

## Como rodar

Com Docker e Docker Compose instalados, execute o comando abaixo na raiz do projeto.

```sh
docker compose up --build -d
```

Abra [o catálogo local](http://127.0.0.1:4173). Na primeira inicialização, o Flyway cria o esquema e o perfil local `demo` carrega dados fictícios em um banco vazio. O volume do MySQL mantém os dados entre reinicializações. Use `docker compose down` para parar o ambiente mantendo o volume.

As portas do MySQL e da API ficam na rede do Compose e o endereço da interface é restrito ao loopback (`127.0.0.1`). A configuração `PONTE_PORT` permite escolher outra porta local e `MYSQL_PASSWORD` define a senha usada na primeira inicialização do volume.

### Atualizar um volume existente

Faça um backup e confirme o esquema antes de adotar o Flyway. O catálogo inicial do commit `7309860`, com três tabelas de negócio, corresponde à versão `1`. O esquema com as tabelas `usuarios` e `inscricoes`, criado antes do Flyway, corresponde à versão `2`.

Na primeira execução com esse volume, configure `PONTE_BASELINE_ON_MIGRATE=true` e `PONTE_BASELINE_VERSION` com a versão correspondente. Rode `docker compose up --build -d` e retire essas duas variáveis após confirmar a migração. Na migração a partir da versão `1`, os horários das turmas existentes recebem o texto “A definir”. Revise os horários antes da demonstração.

## Acesso e papéis de usuário

O catálogo público e os detalhes de turma (`/`, `/turmas/:id`) permanecem abertos sem login. Para se inscrever ou gerenciar ofertas, use **Entrar** ou **Cadastrar** na navegação superior. As contas abaixo são exclusivas do perfil local `demo`.

| Papel | E-mail de demonstração | Senha | Permissões |
| --- | --- | --- | --- |
| `ADMIN` | `admin@ponte.local` | `ponte123` | Aprova organizações e gerencia todos os cadastros |
| `ORGANIZACAO` | `horizonte@example.org` | `ponte123` | Edita a própria organização, gerencia rascunhos em `PENDENTE` e vê inscritos enquanto não estiver `SUSPENSA` (em `SUSPENSA` fica somente leitura) |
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

- `frontend` usa React 19 e Vite, com rotas de catálogo, detalhes de turma, autenticação (com contagem regressiva em `429` via `Retry-After` e redirecionamento ao expirar sessão), inscrições e gestão (modo somente leitura para organização `SUSPENSA`). O Nginx entrega a página e encaminha `/api/`.
- `backend` usa Java 21, Spring Boot, Spring Security, BCrypt e `JdbcClient` com parâmetros SQL vinculados. As sessões ficam no MySQL e são revalidadas no banco a cada requisição autenticada, operações de escrita exigem token CSRF, `/api/auth/login` e `/api/auth/cadastro` aplicam limite de taxa em memória (`429` com `Retry-After`) e todas as datas de negócio seguem o fuso `America/Sao_Paulo`.
- `backend/src/main/resources/db` contém as migrações Flyway (`V1` a `V3`, mais `V5` com índices em `inscricoes(turma_id, status)` e `organizacoes(status)`) e a carga do perfil local de demonstração (`V4`).

Os endpoints públicos ficam em `/api/catalogo` e `/api/catalogo/{id}`. Autenticação usa `/api/auth/login`, `/api/auth/cadastro`, `/api/auth/logout` e `/api/auth/me`. Clientes da API devem obter o token em `GET /api/auth/csrf` e enviar o cabeçalho informado com o cookie de sessão nas requisições de escrita. Os cadastros protegidos usam `/api/organizacoes`, `/api/formacoes` e `/api/turmas`, e as inscrições usam `/api/turmas/{id}/inscricoes`, `/api/inscricoes/{id}` e `/api/minhas-inscricoes`.

## Configuração do preview

O `vercel.json` usa o preset Services com a raiz do repositório como diretório do projeto. Ele serve o Vite em `/` e encaminha `/api/` ao contêiner Spring Boot no mesmo domínio. O contêiner lê a porta de `PORT`.

Use um banco MySQL separado e configure `SPRING_DATASOURCE_URL` (URL JDBC com TLS), `SPRING_DATASOURCE_USERNAME` e `SPRING_DATASOURCE_PASSWORD` no ambiente Preview. Deixe o perfil `demo` desativado. O Flyway inicializa um banco vazio e o cookie da aplicação exige HTTPS. Para preparar o primeiro administrador, cadastre uma conta de aluno sob seu controle e altere o papel dessa conta para `ADMIN` no banco do preview. A revalidação de sessão carrega o novo papel automaticamente na próxima requisição autenticada.

O servidor MySQL DEV do Clever Cloud entrega um certificado sem o nome do host, assinado por uma autoridade certificadora privada. O contêiner importa apenas a autoridade observada na primeira conexão ao endereço fornecido pelo console, em `backend/mysql-preview-cert.pem`, para um armazenamento de confiança exclusivo do banco. Use os parâmetros JDBC `sslMode=VERIFY_CA&trustCertificateKeyStoreUrl=file:/app/mysql-preview.p12&trustCertificateKeyStoreType=PKCS12&trustCertificateKeyStorePassword=changeit&fallbackToSystemTrustStore=false`. Se a autoridade mudar, confirme a nova impressão digital antes de atualizar o arquivo e implantar novamente.

## Verificação

Com a aplicação rodando e Node.js instalado, execute:

```sh
node --test testes/catalogo.test.mjs
node --test testes/seguranca.test.mjs
node --test testes/frontend.test.mjs
```

O build da API (`mvn -B package` dentro do contêiner) executa automaticamente os testes unitários JUnit 5 em `backend/src/test`. As verificações de integração passam pelo mesmo proxy usado pelo navegador, validam acesso anônimo, RBAC por papel, regras de `PENDENTE`/`SUSPENSA`, os três CRUDs, aprovação de organização, corrida de vagas e cadastro concorrente (`Promise.all`), escape de `LIKE`, limite de taxa (`429` + `Retry-After`) e ciclo transacional de inscrição/cancelamento.

Consulte a [revisão do projeto](docs/revisao.md) para ver a conferência dos requisitos da Recode e os resultados da execução.

Foto por [Kampus Production, Pexels](https://www.pexels.com/photo/elderly-using-laptop-in-class-7983557/).
