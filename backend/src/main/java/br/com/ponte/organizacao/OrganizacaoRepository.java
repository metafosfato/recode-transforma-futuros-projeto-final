package br.com.ponte.organizacao;

import br.com.ponte.infraestrutura.jdbc.JdbcMappers;
import br.com.ponte.organizacao.dto.OrganizacaoResponse;
import br.com.ponte.organizacao.dto.SalvarOrganizacaoCommand;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Repository
public class OrganizacaoRepository {
    private static final RowMapper<OrganizacaoResponse> ORGANIZACAO_MAPPER = (rs, rowNum) -> new OrganizacaoResponse(
            rs.getLong("id"),
            rs.getString("nome"),
            rs.getString("cidade"),
            rs.getString("email"),
            rs.getString("telefone"),
            StatusOrganizacao.valueOf(rs.getString("status"))
    );

    private static final String SELECT_BASE = """
            SELECT id, nome, cidade, email, telefone, status
            FROM organizacoes
            """;

    private final JdbcClient jdbc;

    public OrganizacaoRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public List<OrganizacaoResponse> listarTodas() {
        return jdbc.sql(SELECT_BASE + " ORDER BY nome, id")
                .query(ORGANIZACAO_MAPPER)
                .list();
    }

    public List<OrganizacaoResponse> listarPorId(long id) {
        return jdbc.sql(SELECT_BASE + " WHERE id = :orgId ORDER BY nome, id")
                .param("orgId", id)
                .query(ORGANIZACAO_MAPPER)
                .list();
    }

    public Optional<OrganizacaoResponse> buscarPorId(long id) {
        return jdbc.sql(SELECT_BASE + " WHERE id = :id")
                .param("id", id)
                .query(ORGANIZACAO_MAPPER)
                .optional();
    }

    public Optional<StatusOrganizacao> buscarStatusParaAtualizacao(long id) {
        return jdbc.sql("SELECT status FROM organizacoes WHERE id = :id FOR UPDATE")
                .param("id", id)
                .query((rs, rowNum) -> StatusOrganizacao.valueOf(rs.getString("status")))
                .optional();
    }

    public Optional<StatusOrganizacao> buscarStatus(long id) {
        return jdbc.sql("SELECT status FROM organizacoes WHERE id = :id")
                .param("id", id)
                .query(String.class)
                .optional()
                .map(StatusOrganizacao::valueOf);
    }

    public long inserir(SalvarOrganizacaoCommand cmd, StatusOrganizacao status) {
        return JdbcMappers.inserirComChave(jdbc, """
                INSERT INTO organizacoes (nome, cidade, email, telefone, status)
                VALUES (:nome, :cidade, :email, :telefone, :status)
                """, campos(cmd, status));
    }

    public int atualizar(long id, SalvarOrganizacaoCommand cmd, StatusOrganizacao status) {
        Map<String, Object> params = campos(cmd, status);
        params.put("id", id);
        return jdbc.sql("""
                UPDATE organizacoes
                SET nome = :nome, cidade = :cidade, email = :email, telefone = :telefone,
                    status = COALESCE(:status, status)
                WHERE id = :id
                """)
                .params(params)
                .update();
    }

    public int atualizarStatus(long id, StatusOrganizacao status) {
        return jdbc.sql("UPDATE organizacoes SET status = :status WHERE id = :id")
                .param("status", status.name())
                .param("id", id)
                .update();
    }

    public int excluir(long id) {
        return jdbc.sql("DELETE FROM organizacoes WHERE id = :id")
                .param("id", id)
                .update();
    }

    private static Map<String, Object> campos(SalvarOrganizacaoCommand cmd, StatusOrganizacao status) {
        Map<String, Object> mapa = new LinkedHashMap<>();
        mapa.put("nome", cmd.nome());
        mapa.put("cidade", cmd.cidade());
        mapa.put("email", cmd.email());
        mapa.put("telefone", cmd.telefone());
        mapa.put("status", status != null ? status.name() : null);
        return mapa;
    }
}
