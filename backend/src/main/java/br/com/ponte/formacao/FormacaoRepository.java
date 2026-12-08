package br.com.ponte.formacao;

import br.com.ponte.formacao.dto.FormacaoResponse;
import br.com.ponte.formacao.dto.SalvarFormacaoCommand;
import br.com.ponte.infraestrutura.jdbc.JdbcMappers;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@Repository
public class FormacaoRepository {
    private static final RowMapper<FormacaoResponse> FORMACAO_MAPPER = (rs, rowNum) -> new FormacaoResponse(
            rs.getLong("id"),
            rs.getLong("organizacao_id"),
            rs.getString("titulo"),
            rs.getString("area"),
            rs.getString("descricao"),
            rs.getInt("carga_horaria")
    );

    private static final String SELECT_BASE = """
            SELECT id, organizacao_id, titulo, area, descricao, carga_horaria
            FROM formacoes
            """;

    private final JdbcClient jdbc;

    public FormacaoRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public List<FormacaoResponse> listarTodas() {
        return jdbc.sql(SELECT_BASE + " ORDER BY titulo, id")
                .query(FORMACAO_MAPPER)
                .list();
    }

    public List<FormacaoResponse> listarPorOrganizacao(long organizacaoId) {
        return jdbc.sql(SELECT_BASE + " WHERE organizacao_id = :orgId ORDER BY titulo, id")
                .param("orgId", organizacaoId)
                .query(FORMACAO_MAPPER)
                .list();
    }

    public Optional<FormacaoResponse> buscarPorId(long id) {
        return jdbc.sql(SELECT_BASE + " WHERE id = :id")
                .param("id", id)
                .query(FORMACAO_MAPPER)
                .optional();
    }

    public Optional<Long> buscarOrganizacaoIdParaAtualizacao(long id) {
        return jdbc.sql("SELECT organizacao_id FROM formacoes WHERE id = :id FOR UPDATE")
                .param("id", id)
                .query(Long.class)
                .optional();
    }

    public Optional<Long> buscarOrganizacaoId(long formacaoId) {
        return jdbc.sql("SELECT organizacao_id FROM formacoes WHERE id = :id")
                .param("id", formacaoId)
                .query(Long.class)
                .optional();
    }

    public long inserir(SalvarFormacaoCommand cmd) {
        return JdbcMappers.inserirComChave(jdbc, """
                INSERT INTO formacoes (organizacao_id, titulo, area, descricao, carga_horaria)
                VALUES (:organizacaoId, :titulo, :area, :descricao, :cargaHoraria)
                """, campos(cmd));
    }

    public int atualizar(long id, SalvarFormacaoCommand cmd) {
        return jdbc.sql("""
                UPDATE formacoes
                SET organizacao_id = :organizacaoId, titulo = :titulo, area = :area,
                    descricao = :descricao, carga_horaria = :cargaHoraria
                WHERE id = :id
                """)
                .params(campos(cmd))
                .param("id", id)
                .update();
    }

    public int excluir(long id) {
        return jdbc.sql("DELETE FROM formacoes WHERE id = :id")
                .param("id", id)
                .update();
    }

    private static Map<String, Object> campos(SalvarFormacaoCommand cmd) {
        return Map.of(
                "organizacaoId", cmd.organizacaoId(),
                "titulo", cmd.titulo(),
                "area", cmd.area(),
                "descricao", cmd.descricao(),
                "cargaHoraria", cmd.cargaHoraria()
        );
    }
}
