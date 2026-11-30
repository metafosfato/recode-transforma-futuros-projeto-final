SET NAMES utf8mb4;

INSERT INTO organizacoes (id, nome, cidade, email, telefone, status) VALUES
    (1, 'Instituto Horizonte', 'Porto Alegre, RS', 'horizonte@example.org', '(51) 99999-0101', 'APROVADA'),
    (2, 'Rede Oficina Aberta', 'Alegrete, RS', 'oficina@example.org', '(55) 99999-0202', 'APROVADA'),
    (3, 'Coletivo Caminhos', 'Santa Maria, RS', 'caminhos@example.org', '(55) 99999-0303', 'APROVADA');

INSERT INTO usuarios (id, nome, email, senha_hash, papel, organizacao_id, ativo) VALUES
    (1, 'Coordenação Ponte', 'admin@ponte.local', '$2a$10$QI1D3zU9ka4xjEbCnww1U.6YgiMGCR.TVLm8u.C73a8M6Uj6Sg5Ny', 'ADMIN', NULL, TRUE),
    (2, 'Equipe Instituto Horizonte', 'horizonte@example.org', '$2a$10$QI1D3zU9ka4xjEbCnww1U.6YgiMGCR.TVLm8u.C73a8M6Uj6Sg5Ny', 'ORGANIZACAO', 1, TRUE),
    (3, 'Marina Souza', 'aluno@ponte.local', '$2a$10$QI1D3zU9ka4xjEbCnww1U.6YgiMGCR.TVLm8u.C73a8M6Uj6Sg5Ny', 'ALUNO', NULL, TRUE);

INSERT INTO formacoes (id, organizacao_id, titulo, area, descricao, carga_horaria) VALUES
    (1, 1, 'Informática para o dia a dia', 'Tecnologia', 'Pratique navegação, e-mail e documentos digitais em exercícios para quem está começando.', 24),
    (2, 2, 'Comunicação para o trabalho', 'Carreira', 'Exercite a escrita de mensagens profissionais, a apresentação de ideias e a escuta no trabalho.', 16),
    (3, 3, 'Planilhas sem mistério', 'Tecnologia', 'Organize informações, use fórmulas básicas e crie gráficos a partir de situações cotidianas.', 20),
    (4, 2, 'Planejamento de pequenos negócios', 'Empreendedorismo', 'Monte um plano simples de custos, preços e atendimento para testar uma ideia de negócio.', 30);

INSERT INTO turmas (formacao_id, inicio, horario, local_aula, modalidade, vagas, status) VALUES
    (1, DATE_ADD(CURRENT_DATE, INTERVAL 7 DAY), 'Terças e quintas, 19h às 21h', NULL, 'ONLINE', 30, 'ABERTA'),
    (2, DATE_ADD(CURRENT_DATE, INTERVAL 14 DAY), 'Sábados, 9h às 13h', 'Rua dos Andradas, 410 — Centro, Alegrete', 'PRESENCIAL', 18, 'ABERTA'),
    (3, DATE_ADD(CURRENT_DATE, INTERVAL 20 DAY), 'Segundas e quartas, 19h30 às 21h30', NULL, 'ONLINE', 25, 'ABERTA'),
    (4, DATE_ADD(CURRENT_DATE, INTERVAL 28 DAY), 'Quartas, 18h30 às 21h (encontros online e presenciais)', 'Av. Rio Branco, 820 — Centro, Alegrete', 'HIBRIDA', 20, 'ABERTA');
