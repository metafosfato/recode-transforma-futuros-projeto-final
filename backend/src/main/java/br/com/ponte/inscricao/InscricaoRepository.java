package br.com.ponte.inscricao;

import br.com.ponte.infraestrutura.jdbc.JdbcMappers;
import br.com.ponte.inscricao.dto.InscritoTurmaResponse;
import br.com.ponte.inscricao.dto.MinhaInscricaoResponse;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Repository
public class InscricaoRepository {
    public record TurmaBloqueio(long id, int vagas, LocalDate inicio, String status, String orgStatus) {}

    public record InscricaoExistente(long id, long turmaId, long usuarioId, String status) {}

    private static final RowMapper<TurmaBloqueio> TURMA_BLOQUEIO_MAPPER = (rs, rowNum) -> new TurmaBloqueio(
            rs.getLong("id"),
            rs.getInt("vagas"),
            JdbcMappers.getLocalDate(rs, "inicio"),
            rs.getString("status"),
            rs.getString("org_status")
    );

    private static final RowMapper<InscricaoExistente> INSCRICAO_EXISTENTE_MAPPER = (rs, rowNum) -> new InscricaoExistente(
            rs.getLong("id"),
            rs.getLong("turma_id"),
            rs.getLong("usuario_id"),
            rs.getString("status")
    );

    private static final RowMapper<MinhaInscricaoResponse> MINHA_INSCRICAO_MAPPER = (rs, rowNum) -> new MinhaInscricaoResponse(
            rs.getLong("id"),
            rs.getLong("turma_id"),
            rs.getString("status"),
            rs.getTimestamp("criado_em"),
            rs.getString("titulo"),
            rs.getString("area"),
            rs.getInt("carga_horaria"),
            JdbcMappers.getLocalDate(rs, "inicio"),
            rs.getString("horario"),
            rs.getString("local_aula"),
            rs.getString("modalidade"),
            rs.getString("turma_status"),
            rs.getString("organizacao_nome"),
            rs.getString("organizacao_cidade"),
            rs.getString("organizacao_email"),
            rs.getString("organizacao_telefone")
    );

    private static final RowMapper<InscritoTurmaResponse> INSCRITO_TURMA_MAPPER = (rs, rowNum) -> new InscritoTurmaResponse(
            rs.getLong("id"),
            rs.getLong("usuario_id"),
            rs.getString("nome"),
            rs.getString("email"),
            rs.getString("status"),
            rs.getTimestamp("criado_em")
    );

    private final JdbcClient jdbc;

    public InscricaoRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<TurmaBloqueio> travarTurma(long turmaId) {
        return jdbc.sql("""
                SELECT t.id, t.vagas, t.inicio, t.status, o.status AS org_status
                FROM turmas t
                JOIN formacoes f ON f.id = t.formacao_id
                JOIN organizacoes o ON o.id = f.organizacao_id
                WHERE t.id = :turmaId
                FOR UPDATE OF t
                """)
                .param("turmaId", turmaId)
                .query(TURMA_BLOQUEIO_MAPPER)
                .optional();
    }

    public Optional<InscricaoExistente> buscarPorTurmaEUsuario(long turmaId, long usuarioId) {
        return jdbc.sql("""
                SELECT id, turma_id, usuario_id, status
                FROM inscricoes
                WHERE turma_id = :turmaId AND usuario_id = :usuarioId
                """)
                .param("turmaId", turmaId)
                .param("usuarioId", usuarioId)
                .query(INSCRICAO_EXISTENTE_MAPPER)
                .optional();
    }

    public Optional<InscricaoExistente> buscarPorId(long id) {
        return jdbc.sql("""
                SELECT id, turma_id, usuario_id, status
                FROM inscricoes
                WHERE id = :id
                """)
                .param("id", id)
                .query(INSCRICAO_EXISTENTE_MAPPER)
                .optional();
    }

    public int contarConfirmadas(long turmaId) {
        Integer total = jdbc.sql("SELECT COUNT(*) FROM inscricoes WHERE turma_id = :id AND status = 'CONFIRMADA'")
                .param("id", turmaId)
                .query(Integer.class)
                .single();
        return total != null ? total : 0;
    }

    public long inserirConfirmada(long turmaId, long usuarioId) {
        return JdbcMappers.inserirComChave(jdbc, """
                INSERT INTO inscricoes (turma_id, usuario_id, status)
                VALUES (:turmaId, :usuarioId, 'CONFIRMADA')
                """, Map.of("turmaId", turmaId, "usuarioId", usuarioId));
    }

    public int reativarInscricao(long id) {
        return jdbc.sql("""
                UPDATE inscricoes
                SET status = 'CONFIRMADA', criado_em = CURRENT_TIMESTAMP
                WHERE id = :id AND status = 'CANCELADA'
                """)
                .param("id", id)
                .update();
    }

    public int cancelarConfirmada(long id, long usuarioId) {
        return jdbc.sql("""
                UPDATE inscricoes
                SET status = 'CANCELADA'
                WHERE id = :id AND usuario_id = :usuarioId AND status = 'CONFIRMADA'
                """)
                .param("id", id)
                .param("usuarioId", usuarioId)
                .update();
    }

    public int marcarTurmaLotadaSeAberta(long turmaId) {
        return jdbc.sql("UPDATE turmas SET status = 'LOTADA' WHERE id = :turmaId AND status = 'ABERTA'")
                .param("turmaId", turmaId)
                .update();
    }

    public int marcarTurmaLotada(long turmaId) {
        return jdbc.sql("UPDATE turmas SET status = 'LOTADA' WHERE id = :turmaId")
                .param("turmaId", turmaId)
                .update();
    }

    public int reabrirTurmaSeLotada(long turmaId) {
        return jdbc.sql("UPDATE turmas SET status = 'ABERTA' WHERE id = :turmaId AND status = 'LOTADA'")
                .param("turmaId", turmaId)
                .update();
    }

    public List<MinhaInscricaoResponse> listarPorUsuario(long usuarioId) {
        return jdbc.sql("""
                SELECT i.id,
                       i.turma_id,
                       i.status,
                       i.criado_em,
                       f.titulo,
                       f.area,
                       f.carga_horaria,
                       t.inicio,
                       t.horario,
                       t.local_aula,
                       t.modalidade,
                       t.status AS turma_status,
                       o.nome AS organizacao_nome,
                       o.cidade AS organizacao_cidade,
                       o.email AS organizacao_email,
                       o.telefone AS organizacao_telefone
                FROM inscricoes i
                JOIN turmas t ON t.id = i.turma_id
                JOIN formacoes f ON f.id = t.formacao_id
                JOIN organizacoes o ON o.id = f.organizacao_id
                WHERE i.usuario_id = :usuarioId
                ORDER BY i.criado_em DESC, i.id DESC
                """)
                .param("usuarioId", usuarioId)
                .query(MINHA_INSCRICAO_MAPPER)
                .list();
    }

    public Optional<Long> buscarDonoDaTurma(long turmaId) {
        return jdbc.sql("""
                SELECT f.organizacao_id
                FROM turmas t
                JOIN formacoes f ON f.id = t.formacao_id
                WHERE t.id = :turmaId
                """)
                .param("turmaId", turmaId)
                .query(Long.class)
                .optional();
    }

    public List<InscritoTurmaResponse> listarInscritosDaTurma(long turmaId) {
        return jdbc.sql("""
                SELECT i.id,
                       u.id AS usuario_id,
                       u.nome,
                       u.email,
                       i.status,
                       i.criado_em
                FROM inscricoes i
                JOIN usuarios u ON u.id = i.usuario_id
                WHERE i.turma_id = :turmaId
                ORDER BY i.criado_em ASC, i.id ASC
                """)
                .param("turmaId", turmaId)
                .query(INSCRITO_TURMA_MAPPER)
                .list();
    }
}
