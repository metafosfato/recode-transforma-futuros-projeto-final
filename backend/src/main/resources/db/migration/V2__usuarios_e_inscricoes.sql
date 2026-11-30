ALTER TABLE organizacoes
    ADD COLUMN telefone VARCHAR(30) NULL,
    ADD COLUMN status VARCHAR(12) NOT NULL DEFAULT 'APROVADA'
        CHECK (status IN ('PENDENTE', 'APROVADA', 'SUSPENSA'));

ALTER TABLE formacoes ADD INDEX idx_formacoes_area (area);

ALTER TABLE turmas
    ADD COLUMN horario VARCHAR(100) NOT NULL DEFAULT 'A definir',
    ADD COLUMN local_aula VARCHAR(200) NULL,
    ADD COLUMN status VARCHAR(12) NOT NULL DEFAULT 'ABERTA'
        CHECK (status IN ('ABERTA', 'LOTADA', 'CANCELADA')),
    ADD INDEX idx_turmas_inicio_status (inicio, status);

ALTER TABLE turmas ALTER COLUMN horario DROP DEFAULT;

CREATE TABLE usuarios (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(120) NOT NULL,
    email VARCHAR(180) NOT NULL UNIQUE,
    senha_hash VARCHAR(100) NOT NULL,
    papel VARCHAR(16) NOT NULL CHECK (papel IN ('ALUNO', 'ORGANIZACAO', 'ADMIN')),
    organizacao_id BIGINT NULL,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organizacao_id) REFERENCES organizacoes(id)
);

CREATE TABLE inscricoes (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    turma_id BIGINT NOT NULL,
    usuario_id BIGINT NOT NULL,
    status VARCHAR(12) NOT NULL DEFAULT 'CONFIRMADA' CHECK (status IN ('CONFIRMADA', 'CANCELADA')),
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_inscricao_turma_usuario (turma_id, usuario_id),
    FOREIGN KEY (turma_id) REFERENCES turmas(id),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);
