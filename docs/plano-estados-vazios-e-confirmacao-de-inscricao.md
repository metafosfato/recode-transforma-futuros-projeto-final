# Plano de implementação dos estados vazios e da confirmação de inscrição

A primeira entrega melhora dois momentos da Ponte de Aprendizagem. No catálogo, a pessoa entende por que a lista está vazia e consegue desfazer uma busca sem resultados. Depois de se inscrever, recebe uma confirmação com acesso direto a **Minhas inscrições**. A confirmação vale tanto para a inscrição feita pelo cartão do catálogo quanto para a feita na página da turma.

## 1. Estados vazios do catálogo

| Situação | Comportamento esperado |
| --- | --- |
| Consulta concluída sem filtros e sem turmas | Mostrar “Nenhuma turma disponível no momento.” |
| Consulta concluída com filtros e sem resultados | Mostrar “Nenhuma turma corresponde aos filtros selecionados.” e um único botão **Limpar filtros**. |
| Primeira carga ou busca em andamento sem cartões para exibir | Mostrar “Carregando turmas…”. |
| Falha ao consultar o catálogo | Exibir o alerta de erro. Durante uma falha de paginação, os cartões já carregados continuam disponíveis. |
| Consulta com resultados | Exibir a contagem, os cartões e, quando houver outra página, **Mostrar mais turmas**. |

### Implementação

1. Em [Catalogo.tsx](../frontend/src/features/catalogo/Catalogo.tsx), determine se há filtros ativos usando a busca com `trim()`, a área e a modalidade. Essa regra deve corresponder à consulta do catálogo e aos dados simulados. Uma busca com apenas espaços segue o estado sem filtros.
2. Reuse a caixa `.estado-vazio`. Com filtros ativos e resultados, mantenha **Limpar filtros** junto aos campos. Com zero resultados, mostre o botão dentro da caixa. Reuse `limparFiltros` para limpar os três campos e devolver o foco a **Buscar formação**, pois o botão desaparece após o clique.
3. Em [useCatalogo.ts](../frontend/src/features/catalogo/useCatalogo.ts), mantenha a mensagem e a contagem vinculadas ao resultado da consulta atual. Ao trocar os filtros, trate o resultado como pendente até a resposta correspondente. Confira se o cancelamento descarta resultados, erros e fins de carregamento obsoletos, inclusive de uma paginação iniciada antes da troca.
4. Exiba o estado vazio depois de uma resposta bem-sucedida, inclusive no cenário simulado `?data=empty`. Continue usando a região de anúncio da contagem e evite anunciar “0 turmas encontradas” durante a carga ou em caso de falha. A seção **Minhas inscrições** já oferece **Explorar catálogo** quando a lista do aluno está vazia.

## 2. Confirmação com acesso a Minhas inscrições

### Comportamento

- Após o servidor confirmar a inscrição, exibir o texto **Inscrição confirmada!**, um ícone de confirmação e o link **Ver minhas inscrições**.
- Atualizar o cartão ou o detalhe da turma com o estado **Inscrito** e a disponibilidade devolvida pelo servidor. Quando ocupar a última vaga, a pessoa ainda precisa ver que está inscrita e conseguir abrir a lista de inscrições.
- Manter a confirmação visível na tela de origem até a pessoa navegar ou iniciar outra inscrição. Se a rota ou a sessão mudar enquanto o pedido estiver pendente, o retorno tardio fica fora da tela atual.
- Se a inscrição falhar, exibir o erro na tela em que foi iniciada. Em caso de sessão expirada, usar o redirecionamento existente para entrar novamente.

### Implementação

1. Em [App.tsx](../frontend/src/app/App.tsx), use `inscreverNaTurma` como ponto comum aos dois fluxos. Substitua o aviso textual exclusivo do catálogo por um resultado de inscrição associado à rota de origem. Use esse resultado para transmitir sucesso ou erro aos dois componentes. Reserve `erroCatalogo` para falhas da consulta, para que uma falha ao se inscrever apareça mesmo com a lista de turmas funcionando.
2. Preserve o retorno de `inscreverNaTurma` usado por `inscreverNoDetalhe` e a atualização de vagas já feita pelo catálogo. Limpe o aviso ao iniciar outra inscrição, trocar de rota, voltar ou avançar pelo histórico, sair ou expirar a sessão. Antes de publicar o resultado de uma requisição pendente, verifique se a tela de origem e a sessão continuam ativas.
3. Compartilhe um componente pequeno entre a seção **Próximas turmas** de [Catalogo.tsx](../frontend/src/features/catalogo/Catalogo.tsx) e a área de ações de [DetalheTurma.tsx](../frontend/src/features/catalogo/DetalheTurma.tsx). Reuse `.aviso` e a navegação por `aoNavegar` com um link que tenha `href="/minhas-inscricoes"`. No detalhe, use o link da confirmação durante o aviso para evitar duplicar **Gerenciar em minhas inscrições**, que continua disponível para quem abrir uma turma em que já está inscrito.
4. Mantenha uma região `role="status"` montada para anunciar o texto de sucesso. Faça do link um elemento separado, alcançável por teclado, e marque o ícone decorativo com `aria-hidden="true"`. Se o botão **Inscrever-se** que tinha foco for substituído pelo selo **Inscrito**, mova o foco para **Ver minhas inscrições** após a atualização. Use `role="alert"` para a falha. Ao seguir o link, use o foco de navegação que o aplicativo já aplica ao conteúdo principal.
5. Em [catalogo.css](../frontend/src/features/catalogo/catalogo.css), use os tokens existentes para contraste e foco visível. Anime só a entrada do ícone, uma vez, por cerca de `150ms`, com a curva `--ease-out`. Sob `prefers-reduced-motion: reduce`, exiba o ícone estático. Permita que o texto e o link quebrem linha em telas estreitas.

## Sequência de trabalho

1. Ajustar a condição de filtro e os estados da consulta. Validar catálogo vazio, busca sem resultado e falha de carregamento.
2. Conectar o retorno de inscrição às duas telas. Validar sucesso, falha, última vaga e acesso a **Minhas inscrições**.
3. Aplicar a animação e conferir foco, leitura do aviso e layout. Executar as verificações da entrega.

## Validação antes da entrega

| Cenário | Como verificar | Resultado esperado |
| --- | --- | --- |
| Catálogo sem turmas | Abrir `/?data=empty` no Vite em modo de desenvolvimento | Aparece a mensagem de indisponibilidade. Uma busca só com espaços conserva esse estado. |
| Busca sem resultados | Em um catálogo com turmas, digitar um termo impossível ou combinar filtros incompatíveis. Acionar **Limpar filtros** pelo teclado | Aparece um único botão de limpeza. A busca recebe foco, os três filtros voltam ao padrão e os cartões reaparecem. |
| Carga, erro e concorrência | Atrasar a API local, trocar rapidamente os filtros e simular uma falha de consulta | O estado vazio só aparece após a resposta válida da consulta mais recente. Uma falha apresenta o alerta correspondente. |
| Inscrição pelo catálogo e pelo detalhe | Como aluno, usar uma turma com vaga em cada cenário. Abrir **Ver minhas inscrições** | O aviso aparece na tela de origem e a lista contém a inscrição recém-criada. Ao voltar, o cartão mostra **Inscrito** e o aviso antigo já saiu. |
| Última vaga e falha na inscrição | Usar uma turma com uma vaga e, em outra tentativa, provocar conflito de vaga no ambiente local | A última vaga confirmada aparece na lista do aluno. O conflito exibe um alerta na tela de origem e o selo conserva o estado real. |
| Resposta tardia | Atrasar a resposta da inscrição e sair da tela ou voltar pelo histórico antes de recebê-la | A resposta fica associada ao fluxo de origem. Ao abrir a lista de inscrições, o resultado consultado vem do servidor. |
| Acessibilidade e layout | Usar teclado e leitor de tela, alternar movimento reduzido e temas claro e escuro, testar a `320px` e `1280px` | A confirmação é anunciada uma vez, as ações têm foco visível, o ícone fica estático com movimento reduzido e o aviso cabe na tela. |

A partir da raiz do projeto, executar após a implementação.

```powershell
npm --prefix frontend run build
node --test testes/frontend.test.mjs
impeccable detect --json frontend/index.html frontend/src
```

O detector deve terminar com zero avisos. Acrescente uma cobertura de regressão pequena para a distinção dos estados vazios e para a presença da confirmação nos dois pontos de entrada, usando [testes/frontend.test.mjs](../testes/frontend.test.mjs) para as verificações que couberem no padrão atual. A matriz no navegador cobre foco, anúncios e respostas atrasadas.

Para validar a persistência e a última vaga, suba o ambiente local com `docker compose up --build -d` e execute `node --test testes/catalogo.test.mjs` a partir da raiz. Use o banco de teste local e, ao concluir, cancele as inscrições de teste, remova os registros temporários e confira a base inicial de 3 organizações, 4 formações e 4 turmas.
