# Ponte de Aprendizagem

<p align="center">
  <img src="docs/imagens/ponte-aprendizagem.gif" alt="Animação de dois livros na apresentação da Ponte de Aprendizagem" width="560">
</p>

A Ponte de Aprendizagem reúne formações gratuitas para pessoas com 18 anos ou mais. Estudantes encontram turmas por tema, cidade ou modalidade e podem se inscrever. Organizações gerenciam ofertas, horários, vagas e listas de inscritos.

Projeto final do programa Transforma Futuros da Recode, alinhado ao **ODS 4 — Educação de Qualidade**. Em um piloto, o impacto pode ser acompanhado pelo tempo que uma pessoa leva para encontrar uma turma e pela proporção de ofertas com informações atualizadas.

Esta apresentação acompanha a branch `sprint-1/homologacao`.

## Como rodar

Com Docker e Docker Compose instalados, execute o comando na raiz do projeto.

```sh
docker compose up --build -d
```

Abra o [catálogo local](http://127.0.0.1:4173). O ambiente de demonstração inclui dados fictícios. Consulte o [guia de uso](https://github.com/metafosfato/recode-transforma-futuros-projeto-final/wiki/Uso-e-demonstracao) para acessar as contas de demonstração e testar os três cadastros.

## API no Postman

Importe a [coleção da API](docs/ponte-api.postman_collection.json) no Postman e siga as instruções da coleção para autenticar e testar os endpoints no ambiente local.

## Wiki do projeto

A [wiki da Ponte de Aprendizagem](https://github.com/metafosfato/recode-transforma-futuros-projeto-final/wiki) reúne os guias de uso e demonstração, ambiente local e testes, arquitetura e API e implantação de homologação.

Veja também a [revisão dos requisitos da Recode](docs/revisao.md).

Foto da aplicação por [Kampus Production, Pexels](https://www.pexels.com/photo/elderly-using-laptop-in-class-7983557/).
