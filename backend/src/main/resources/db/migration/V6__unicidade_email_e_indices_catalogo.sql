UPDATE organizacoes
SET email = LOWER(TRIM(email));

UPDATE organizacoes o
JOIN (
    SELECT id,
           ROW_NUMBER() OVER (PARTITION BY email ORDER BY id) AS ordem
    FROM organizacoes
) dup ON dup.id = o.id
SET o.email = CASE
    WHEN LOCATE('@', o.email) > 0 THEN CONCAT(
        LEFT(
            SUBSTRING_INDEX(o.email, '@', 1),
            175 - CHAR_LENGTH(LEFT(SUBSTRING_INDEX(o.email, '@', -1), 100)) - CHAR_LENGTH(CAST(o.id AS CHAR))
        ),
        '+dup',
        o.id,
        '@',
        LEFT(SUBSTRING_INDEX(o.email, '@', -1), 100)
    )
    ELSE LEFT(CONCAT('dup-', o.id, '-', o.email), 180)
END
WHERE dup.ordem > 1;

ALTER TABLE organizacoes
    ADD CONSTRAINT uk_organizacoes_email UNIQUE (email);

CREATE INDEX idx_formacoes_organizacao ON formacoes (organizacao_id);
CREATE INDEX idx_turmas_formacao ON turmas (formacao_id);
CREATE INDEX idx_turmas_catalogo_modalidade ON turmas (inicio, status, modalidade, formacao_id);
