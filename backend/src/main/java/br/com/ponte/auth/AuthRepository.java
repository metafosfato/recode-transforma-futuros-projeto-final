package br.com.ponte.auth;

import br.com.ponte.infraestrutura.jdbc.JdbcMappers;
import br.com.ponte.seguranca.UsuarioAutenticado;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

@Repository
public class AuthRepository {
    public record UsuarioBanco(
            long id,
            String nome,
            String email,
            String senhaHash,
            UsuarioAutenticado.Papel papel,
            Long organizacaoId,
            boolean ativo,
            String organizacaoNome,
            String organizacaoStatus
    ) {}

    private static final RowMapper<UsuarioBanco> USUARIO_MAPPER = (rs, rowNum) -> new UsuarioBanco(
            rs.getLong("id"),
            rs.getString("nome"),
            rs.getString("email"),
            rs.getString("senha_hash"),
            UsuarioAutenticado.Papel.valueOf(rs.getString("papel")),
            JdbcMappers.getNullableLong(rs, "organizacao_id"),
            rs.getBoolean("ativo"),
            rs.getString("organizacao_nome"),
            rs.getString("organizacao_status")
    );

    private static final String SELECT_USUARIO = """
            SELECT u.id, u.nome, u.email, u.senha_hash, u.papel, u.organizacao_id, u.ativo,
                   o.nome AS organizacao_nome, o.status AS organizacao_status
            FROM usuarios u
            LEFT JOIN organizacoes o ON o.id = u.organizacao_id
            """;

    private final JdbcClient jdbc;

    public AuthRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<UsuarioBanco> buscarPorEmail(String email) {
        return jdbc.sql(SELECT_USUARIO + " WHERE u.email = :email")
                .param("email", email)
                .query(USUARIO_MAPPER)
                .optional();
    }

    public Optional<UsuarioBanco> buscarPorId(long id) {
        return jdbc.sql(SELECT_USUARIO + " WHERE u.id = :id")
                .param("id", id)
                .query(USUARIO_MAPPER)
                .optional();
    }

    public boolean existeUsuarioPorEmail(String email) {
        Integer total = jdbc.sql("SELECT COUNT(*) FROM usuarios WHERE email = :email")
                .param("email", email)
                .query(Integer.class)
                .single();
        return total != null && total > 0;
    }

    public boolean existeOrganizacaoPorEmail(String email) {
        Integer total = jdbc.sql("SELECT COUNT(*) FROM organizacoes WHERE email = :email")
                .param("email", email)
                .query(Integer.class)
                .single();
        return total != null && total > 0;
    }

    public long inserirOrganizacaoPendente(String nome, String cidade, String email, String telefone) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("nome", nome);
        params.put("cidade", cidade);
        params.put("email", email);
        params.put("telefone", telefone);
        return JdbcMappers.inserirComChave(jdbc, """
                INSERT INTO organizacoes (nome, cidade, email, telefone, status)
                VALUES (:nome, :cidade, :email, :telefone, 'PENDENTE')
                """, params);
    }

    public long inserirUsuario(
            String nome,
            String email,
            String senhaHash,
            UsuarioAutenticado.Papel papel,
            Long organizacaoId
    ) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("nome", nome);
        params.put("email", email);
        params.put("senhaHash", senhaHash);
        params.put("papel", papel.name());
        params.put("organizacaoId", organizacaoId);
        return JdbcMappers.inserirComChave(jdbc, """
                INSERT INTO usuarios (nome, email, senha_hash, papel, organizacao_id, ativo)
                VALUES (:nome, :email, :senhaHash, :papel, :organizacaoId, TRUE)
                """, params);
    }
}
