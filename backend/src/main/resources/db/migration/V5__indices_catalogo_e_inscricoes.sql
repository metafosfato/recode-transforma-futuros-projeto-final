ALTER TABLE inscricoes ADD INDEX idx_inscricoes_turma_status (turma_id, status);
ALTER TABLE organizacoes ADD INDEX idx_organizacoes_status (status);
