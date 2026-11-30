SET NAMES utf8mb4;

INSERT INTO organizacoes (id, nome, cidade, email) VALUES
    (1, 'Instituto Horizonte', 'Porto Alegre, RS', 'horizonte@example.org'),
    (2, 'Rede Oficina Aberta', 'Alegrete, RS', 'oficina@example.org'),
    (3, 'Coletivo Caminhos', 'Santa Maria, RS', 'caminhos@example.org');

INSERT INTO formacoes (id, organizacao_id, titulo, area, descricao, carga_horaria) VALUES
    (1, 1, 'Informática para o dia a dia', 'Tecnologia', 'Pratique navegação, e-mail e documentos digitais em exercícios para quem está começando.', 24),
    (2, 2, 'Comunicação para o trabalho', 'Carreira', 'Exercite a escrita de mensagens profissionais, a apresentação de ideias e a escuta no trabalho.', 16),
    (3, 3, 'Planilhas sem mistério', 'Tecnologia', 'Organize informações, use fórmulas básicas e crie gráficos a partir de situações cotidianas.', 20),
    (4, 2, 'Planejamento de pequenos negócios', 'Empreendedorismo', 'Monte um plano simples de custos, preços e atendimento para testar uma ideia de negócio.', 30);

INSERT INTO turmas (formacao_id, inicio, modalidade, vagas) VALUES
    (1, DATE_ADD(CURRENT_DATE, INTERVAL 7 DAY), 'ONLINE', 30),
    (2, DATE_ADD(CURRENT_DATE, INTERVAL 14 DAY), 'PRESENCIAL', 18),
    (3, DATE_ADD(CURRENT_DATE, INTERVAL 20 DAY), 'ONLINE', 25),
    (4, DATE_ADD(CURRENT_DATE, INTERVAL 28 DAY), 'HIBRIDA', 20);
