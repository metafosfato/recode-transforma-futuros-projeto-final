# Sprint 2 — Robustez da Ponte de Aprendizagem

**Objetivo.** Aplicar padrões de projeto aos fluxos em que concorrência, falhas de rede ou regras duplicadas podem causar inconsistências.

A sprint parte de `software_engineering_patterns_refactor` (`6ed1e61`), que já organiza o backend por domínio e usa um reducer na gestão do frontend. A [wiki de arquitetura](wiki/Arquitetura-e-Padroes.md) descreve essa base.

| Ordem | Fluxo | Padrão e critério de aceite |
| --- | --- | --- |
| 1 | Catálogo público | **Repository e Service Layer.** Contagem, itens e áreas usam dados consistentes na mesma resposta. **Hook React.** Trocar de filtro durante uma paginação cancela a requisição antiga e permite paginar os novos resultados. |
| 2 | Inscrições | Verificar a transação de inscrição e cancelamento no MySQL. No frontend, associar o resultado à sessão e à tela de origem. Validar disputa pela última vaga, resposta tardia e consulta da inscrição após navegar. |
| 3 | Gestão | Exercitar o reducer existente em falhas de atualização da lista. Após uma escrita confirmada, a recuperação deve consultar o servidor sem reenviar a mutação. |

Para fechar a sprint, os fluxos precisam passar pelos testes de regressão e pela integração com MySQL. As mudanças de comportamento visível precisam de verificação no navegador.
