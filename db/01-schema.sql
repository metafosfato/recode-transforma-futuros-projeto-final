CREATE TABLE organizacoes (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(120) NOT NULL,
    cidade VARCHAR(120) NOT NULL,
    email VARCHAR(180) NOT NULL,
    telefone VARCHAR(30) NULL,
    status VARCHAR(12) NOT NULL DEFAULT 'APROVADA' CHECK (status IN ('PENDENTE', 'APROVADA', 'SUSPENSA'))
);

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

CREATE TABLE formacoes (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    organizacao_id BIGINT NOT NULL,
    titulo VARCHAR(150) NOT NULL,
    area VARCHAR(80) NOT NULL,
    descricao VARCHAR(600) NOT NULL,
    carga_horaria SMALLINT UNSIGNED NOT NULL CHECK (carga_horaria BETWEEN 1 AND 1000),
    INDEX idx_formacoes_area (area),
    FOREIGN KEY (organizacao_id) REFERENCES organizacoes(id)
);

CREATE TABLE turmas (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    formacao_id BIGINT NOT NULL,
    inicio DATE NOT NULL,
    horario VARCHAR(100) NOT NULL,
    local_aula VARCHAR(200) NULL,
    modalidade VARCHAR(12) NOT NULL CHECK (modalidade IN ('ONLINE', 'PRESENCIAL', 'HIBRIDA')),
    vagas SMALLINT UNSIGNED NOT NULL CHECK (vagas BETWEEN 1 AND 500),
    status VARCHAR(12) NOT NULL DEFAULT 'ABERTA' CHECK (status IN ('ABERTA', 'LOTADA', 'CANCELADA')),
    INDEX idx_turmas_inicio_status (inicio, status),
    FOREIGN KEY (formacao_id) REFERENCES formacoes(id)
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
