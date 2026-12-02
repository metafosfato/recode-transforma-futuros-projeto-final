CREATE TABLE organizacoes (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(120) NOT NULL,
    cidade VARCHAR(120) NOT NULL,
    email VARCHAR(180) NOT NULL
);

CREATE TABLE formacoes (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    organizacao_id BIGINT NOT NULL,
    titulo VARCHAR(150) NOT NULL,
    area VARCHAR(80) NOT NULL,
    descricao VARCHAR(600) NOT NULL,
    carga_horaria SMALLINT UNSIGNED NOT NULL CHECK (carga_horaria BETWEEN 1 AND 1000),
    FOREIGN KEY (organizacao_id) REFERENCES organizacoes(id)
);

CREATE TABLE turmas (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    formacao_id BIGINT NOT NULL,
    inicio DATE NOT NULL,
    modalidade VARCHAR(12) NOT NULL CHECK (modalidade IN ('ONLINE', 'PRESENCIAL', 'HIBRIDA')),
    vagas SMALLINT UNSIGNED NOT NULL CHECK (vagas BETWEEN 1 AND 500),
    FOREIGN KEY (formacao_id) REFERENCES formacoes(id)
);
