SET NAMES utf8mb4;

-- Preserve dados existentes quando um volume local passa a usar Flyway.
SET @demo_vazio = NOT EXISTS (SELECT 1 FROM organizacoes) AND NOT EXISTS (SELECT 1 FROM usuarios);

INSERT INTO organizacoes (id, nome, cidade, email, telefone, status)
SELECT * FROM (VALUES
    ROW(1, 'Instituto Horizonte', 'Porto Alegre, RS', 'horizonte@example.org', '(51) 99999-0101', 'APROVADA'),
    ROW(2, 'Rede Oficina Aberta', 'Alegrete, RS', 'oficina@example.org', '(55) 99999-0202', 'APROVADA'),
    ROW(3, 'Coletivo Caminhos', 'Santa Maria, RS', 'caminhos@example.org', '(55) 99999-0303', 'APROVADA')
) AS demo WHERE @demo_vazio;

INSERT INTO usuarios (id, nome, email, senha_hash, papel, organizacao_id, ativo)
SELECT * FROM (VALUES
    ROW(1, 'Coordenação Ponte', 'admin@ponte.local', '$2a$10$QI1D3zU9ka4xjEbCnww1U.6YgiMGCR.TVLm8u.C73a8M6Uj6Sg5Ny', 'ADMIN', NULL, TRUE),
    ROW(2, 'Equipe Instituto Horizonte', 'horizonte@example.org', '$2a$10$QI1D3zU9ka4xjEbCnww1U.6YgiMGCR.TVLm8u.C73a8M6Uj6Sg5Ny', 'ORGANIZACAO', 1, TRUE),
    ROW(3, 'Marina Souza', 'aluno@ponte.local', '$2a$10$QI1D3zU9ka4xjEbCnww1U.6YgiMGCR.TVLm8u.C73a8M6Uj6Sg5Ny', 'ALUNO', NULL, TRUE)
) AS demo WHERE @demo_vazio;

INSERT INTO formacoes (id, organizacao_id, titulo, area, descricao, carga_horaria)
SELECT * FROM (VALUES
    ROW(1, 1, 'Informática para o dia a dia', 'Tecnologia', 'Pratique navegação, e-mail e documentos digitais em exercícios para quem está começando.', 24),
    ROW(2, 2, 'Comunicação para o trabalho', 'Carreira', 'Exercite a escrita de mensagens profissionais, a apresentação de ideias e a escuta no trabalho.', 16),
    ROW(3, 3, 'Planilhas sem mistério', 'Tecnologia', 'Organize informações, use fórmulas básicas e crie gráficos a partir de situações cotidianas.', 20),
    ROW(4, 2, 'Planejamento de pequenos negócios', 'Empreendedorismo', 'Monte um plano simples de custos, preços e atendimento para testar uma ideia de negócio.', 30)
) AS demo WHERE @demo_vazio;

INSERT INTO turmas (formacao_id, inicio, horario, local_aula, modalidade, vagas, status)
SELECT * FROM (VALUES
    ROW(1, DATE_ADD(CURRENT_DATE, INTERVAL 7 DAY), 'Terças e quintas, 19h às 21h', NULL, 'ONLINE', 30, 'ABERTA'),
    ROW(2, DATE_ADD(CURRENT_DATE, INTERVAL 14 DAY), 'Sábados, 9h às 13h', 'Rua dos Andradas, 410 — Centro, Alegrete', 'PRESENCIAL', 18, 'ABERTA'),
    ROW(3, DATE_ADD(CURRENT_DATE, INTERVAL 20 DAY), 'Segundas e quartas, 19h30 às 21h30', NULL, 'ONLINE', 25, 'ABERTA'),
    ROW(4, DATE_ADD(CURRENT_DATE, INTERVAL 28 DAY), 'Quartas, 18h30 às 21h (encontros online e presenciais)', 'Av. Rio Branco, 820 — Centro, Alegrete', 'HIBRIDA', 20, 'ABERTA')
) AS demo WHERE @demo_vazio;
