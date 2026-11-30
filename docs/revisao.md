# Revisão do projeto final

| Critério da Recode | Evidência |
| --- | --- |
| Problema, público e impacto | O catálogo reúne ofertas dispersas de formação gratuita. Ele foi projetado para adultos e organizações que oferecem cursos. O README descreve o impacto esperado e duas formas de acompanhá-lo em um piloto. |
| Alinhamento a pelo menos um ODS | ODS 4 — Educação de Qualidade, com foco no acesso de adultos à formação. |
| MySQL estruturado | `db/01-schema.sql` define três tabelas ligadas por chaves estrangeiras. A carga inicial usa registros fictícios. |
| Backend Java e API funcional | A API Spring Boot expõe três coleções REST. O JDBC usa parâmetros vinculados para inserir, consultar, atualizar e remover dados. |
| Três CRUDs completos no frontend | O painel React permite criar, listar, editar e excluir organizações, formações e turmas. |
| Componentização em React | Catálogo, gestão, cartões, formulário e campos têm componentes próprios. |

## Verificação local

- O frontend compilou com Vite e o backend compilou e empacotou com Maven e Java 21.
- O teste de integração rodou via Nginx, Spring Boot e MySQL. Conferiu os três ciclos de cadastro, os vínculos inválidos, as exclusões de registros referenciados, os campos inválidos e os acentos da carga inicial.
- No Chrome, os três cadastros passaram por criação, listagem, edição e exclusão. A turma apareceu no catálogo com 25 vagas, 16 horas e modalidade híbrida. Os dados permaneceram após recarregar a página e os registros temporários foram removidos ao fim da verificação.
- A busca encontrou a formação mesmo sem os acentos no termo digitado. O catálogo usou uma coluna e ficou sem rolagem horizontal na largura de 390 px.

## Mapeamento com Graphify

O Graphify foi executado localmente em modo de análise de código, com o parser de SQL. O grafo registrou 153 nós e 238 ligações. A análise identificou a relação entre `Gestao`, `Editor` e a função de acesso à API, além das referências entre as tabelas no esquema MySQL. O teste de integração confirmou o comportamento das requisições HTTP e da persistência.

O ambiente de demonstração é local e a área de gestão funciona sem login. A implantação pública exigiria autenticação e controle de acesso para os cadastros.
