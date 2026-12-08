package br.com.ponte.turma;

import br.com.ponte.infraestrutura.jdbc.JdbcMappers;
import br.com.ponte.turma.dto.SalvarTurmaCommand;
import br.com.ponte.turma.dto.TurmaResponse;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Repository
public class TurmaRepository {
    public record TurmaEdicao(long formacaoId, StatusTurma status) {}

    private static final RowMapper<TurmaResponse> TURMA_MAPPER = (rs, rowNum) -> new TurmaResponse(
            rs.getLong("id"),
            rs.getLong("formacao_id"),
            JdbcMappers.getLocalDate(rs, "inicio"),
            rs.getString("horario"),
            rs.getString("local_aula"),
            Modalidade.valueOf(rs.getString("modalidade")),
            rs.getInt("vagas"),
            StatusTurma.valueOf(rs.getString("status")),
            rs.getInt("vagas_disponiveis")
    );

    private static final String SELECT_BASE = """
            SELECT t.id, t.formacao_id, t.inicio, t.horario, t.local_aula, t.modalidade, t.vagas, t.status,
                   GREATEST(0, CAST(t.vagas AS SIGNED) - COALESCE(ic.confirmadas, 0)) AS vagas_disponiveis
            FROM turmas t
            """;

    private static final String JOIN_CONFIRMADAS = """
            LEFT JOIN (
                SELECT turma_id, COUNT(*) AS confirmadas
                FROM inscricoes
                WHERE status = 'CONFIRMADA'
                GROUP BY turma_id
            ) ic ON ic.turma_id = t.id
            """;

    private final JdbcClient jdbc;

    public TurmaRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public List<TurmaResponse> listarTodas() {
        return jdbc.sql(SELECT_BASE + JOIN_CONFIRMADAS + " ORDER BY t.inicio, t.id")
                .query(TURMA_MAPPER)
                .list();
    }

    public List<TurmaResponse> listarPorOrganizacao(long organizacaoId) {
        return jdbc.sql(SELECT_BASE + " JOIN formacoes f ON f.id = t.formacao_id " + JOIN_CONFIRMADAS
                        + " WHERE f.organizacao_id = :orgId ORDER BY t.inicio, t.id")
                .param("orgId", organizacaoId)
                .query(TURMA_MAPPER)
                .list();
    }

    public Optional<TurmaResponse> buscarPorId(long id) {
        return jdbc.sql(SELECT_BASE + JOIN_CONFIRMADAS + " WHERE t.id = :id")
                .param("id", id)
                .query(TURMA_MAPPER)
                .optional();
    }

    public Optional<TurmaEdicao> buscarParaEdicaoComTrava(long id) {
        return jdbc.sql("SELECT formacao_id, status FROM turmas WHERE id = :id FOR UPDATE")
                .param("id", id)
                .query((rs, rowNum) -> new TurmaEdicao(
                        rs.getLong("formacao_id"),
                        StatusTurma.valueOf(rs.getString("status"))
                ))
                .optional();
    }

    public Optional<Long> buscarFormacaoIdComTrava(long id) {
        return jdbc.sql("SELECT formacao_id FROM turmas WHERE id = :id FOR UPDATE")
                .param("id", id)
                .query(Long.class)
                .optional();
    }

    public int contarInscricoesConfirmadas(long turmaId) {
        Integer total = jdbc.sql("SELECT COUNT(*) FROM inscricoes WHERE turma_id = :id AND status = 'CONFIRMADA'")
                .param("id", turmaId)
                .query(Integer.class)
                .single();
        return total != null ? total : 0;
    }

    public int excluirInscricoesCanceladas(long turmaId) {
        return jdbc.sql("DELETE FROM inscricoes WHERE turma_id = :id AND status = 'CANCELADA'")
                .param("id", turmaId)
                .update();
    }

    public long inserir(SalvarTurmaCommand cmd, StatusTurma status) {
        return JdbcMappers.inserirComChave(jdbc, """
                INSERT INTO turmas (formacao_id, inicio, horario, local_aula, modalidade, vagas, status)
                VALUES (:formacaoId, :inicio, :horario, :localAula, :modalidade, :vagas, :status)
                """, campos(cmd, status));
    }

    public int atualizar(long id, SalvarTurmaCommand cmd, StatusTurma status) {
        return jdbc.sql("""
                UPDATE turmas
                SET formacao_id = :formacaoId, inicio = :inicio, horario = :horario,
                    local_aula = :localAula, modalidade = :modalidade, vagas = :vagas, status = :status
                WHERE id = :id
                """)
                .params(campos(cmd, status))
                .param("id", id)
                .update();
    }

    public int excluir(long id) {
        return jdbc.sql("DELETE FROM turmas WHERE id = :id")
                .param("id", id)
                .update();
    }

    private static Map<String, Object> campos(SalvarTurmaCommand cmd, StatusTurma status) {
        Map<String, Object> mapa = new LinkedHashMap<>();
        mapa.put("formacaoId", cmd.formacaoId());
        mapa.put("inicio", cmd.inicio());
        mapa.put("horario", cmd.horario());
        mapa.put("localAula", cmd.localAula());
        mapa.put("modalidade", cmd.modalidade().name());
        mapa.put("vagas", cmd.vagas());
        mapa.put("status", status.name());
        return mapa;
    }
}
