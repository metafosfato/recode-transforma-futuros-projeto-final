# Ponte de Aprendizagem

A Ponte de Aprendizagem reúne formações gratuitas para pessoas com 18 anos ou mais. Quem quer estudar pode consultar as turmas por tema, cidade e modalidade. Organizações podem cadastrar suas ofertas e manter datas e vagas atualizadas em um único lugar.

Projeto final do programa Transforma Futuros da Recode, alinhado ao **ODS 4 — Educação de Qualidade**. O impacto esperado é reduzir o tempo necessário para encontrar oportunidades de formação e facilitar a divulgação de ofertas por organizações. Em um piloto, esse impacto pode ser acompanhado pelo tempo para localizar uma turma e pela proporção de ofertas com informações atualizadas.

## Como rodar

Com Docker e Docker Compose instalados, execute o comando abaixo na raiz do projeto.

```sh
docker compose up --build -d
```

Abra [o catálogo local](http://127.0.0.1:4173). A primeira inicialização cria o esquema e carrega dados fictícios. A opção **Gerenciar ofertas** abre os cadastros. O volume do MySQL mantém os dados entre reinicializações. Use `docker compose down` para parar o ambiente mantendo o volume.

As portas do MySQL e da API ficam na rede do Compose. O endereço da interface é restrito ao loopback e o painel de demonstração funciona sem autenticação. A configuração `PONTE_PORT` permite escolher outra porta local e `MYSQL_PASSWORD` define a senha usada na primeira inicialização do volume.

## O que demonstrar

| Cadastro | Relação | Operações na interface |
| --- | --- | --- |
| Organizações | Responsáveis por formações | Criar, listar, editar e excluir |
| Formações | Pertencem a uma organização | Criar, listar, editar e excluir |
| Turmas | Pertencem a uma formação | Criar, listar, editar e excluir |

Crie uma organização, vincule uma formação e programe uma turma futura. A turma aparece no catálogo. Edite dados nos três cadastros e confirme a alteração no catálogo. Exclua na ordem turma → formação → organização. Os vínculos do MySQL impedem a remoção de registros ainda usados por outros cadastros.

## Estrutura

```mermaid
erDiagram
    ORGANIZACOES ||--o{ FORMACOES : oferece
    FORMACOES ||--o{ TURMAS : programa
```

- `frontend` usa React e Vite, com componentes de catálogo, gestão e formulário. O Nginx entrega a página e encaminha `/api/`.
- `backend` usa Java 21, Spring Boot e JDBC com parâmetros SQL vinculados.
- `db` contém o esquema relacional e os dados demonstrativos do MySQL.

Cada recurso oferece `GET` da coleção, `POST` para criação e `GET`, `PUT` e `DELETE` para um ID. Os recursos são `/api/organizacoes`, `/api/formacoes` e `/api/turmas`.

## Verificação

Com a aplicação rodando e Node.js instalado, execute `node --test testes/catalogo.test.mjs`. A verificação passa pelo mesmo proxy usado pelo navegador, exercita os três CRUDs e remove os registros criados no teste.

Consulte a [revisão do projeto](docs/revisao.md) para ver a conferência dos requisitos da Recode e os resultados da execução.

Foto por [Kampus Production, Pexels](https://www.pexels.com/photo/elderly-using-laptop-in-class-7983557/).
