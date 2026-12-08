package br.com.ponte.catalogo;

import br.com.ponte.catalogo.dto.CatalogoFiltroQuery;
import br.com.ponte.catalogo.dto.CatalogoResponse;
import br.com.ponte.catalogo.dto.ItemCatalogoResponse;
import br.com.ponte.infraestrutura.jdbc.JdbcMappers;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

@Repository
public class CatalogoPublicoRepository {
    private static final String FILTRO_VISIBILIDADE_LISTA = """
            WHERE o.status = 'APROVADA'
              AND t.inicio >= :hoje
              AND t.status <> 'CANCELADA'
            """;

    private static final RowMapper<ItemCatalogoResponse> ITEM_MAPPER = (rs, rowNum) -> new ItemCatalogoResponse(
            rs.getLong("id"),
            rs.getLong("formacao_id"),
            rs.getLong("organizacao_id"),
            rs.getString("titulo"),
            rs.getString("area"),
            rs.getString("descricao"),
            rs.getInt("carga_horaria"),
            JdbcMappers.getLocalDate(rs, "inicio"),
            rs.getString("horario"),
            rs.getString("local_aula"),
            rs.getString("modalidade"),
            rs.getInt("vagas"),
            rs.getInt("vagas_disponiveis"),
            rs.getString("status"),
            rs.getString("organizacao_nome"),
            rs.getString("organizacao_cidade"),
            rs.getString("organizacao_email"),
            rs.getString("organizacao_telefone"),
            rs.getBoolean("inscrito"),
            JdbcMappers.getNullableLong(rs, "inscricao_id")
    );

    private static final String SELECT_ITEM_BASE = """
            SELECT t.id,
                   f.id AS formacao_id,
                   o.id AS organizacao_id,
                   f.titulo,
                   f.area,
                   f.descricao,
                   f.carga_horaria,
                   t.inicio,
                   t.horario,
                   t.local_aula,
                   t.modalidade,
                   t.vagas,
                   GREATEST(0, CAST(t.vagas AS SIGNED) - COALESCE(ic.confirmadas, 0)) AS vagas_disponiveis,
                   t.status,
                   o.nome AS organizacao_nome,
                   o.cidade AS organizacao_cidade,
                   o.email AS organizacao_email,
                   o.telefone AS organizacao_telefone,
                   (minha.id IS NOT NULL) AS inscrito,
                   minha.id AS inscricao_id
            FROM turmas t
            JOIN formacoes f ON f.id = t.formacao_id
            JOIN organizacoes o ON o.id = f.organizacao_id
            LEFT JOIN (
                SELECT turma_id, COUNT(*) AS confirmadas
                FROM inscricoes
                WHERE status = 'CONFIRMADA'
                GROUP BY turma_id
            ) ic ON ic.turma_id = t.id
            LEFT JOIN inscricoes minha
              ON minha.turma_id = t.id
             AND minha.usuario_id = :usuarioId
             AND minha.status = 'CONFIRMADA'
            """;

    private final JdbcClient jdbc;

    public CatalogoPublicoRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public CatalogoResponse listar(CatalogoFiltroQuery filtro, LocalDate hoje, Long usuarioId) {
        StringBuilder where = new StringBuilder(FILTRO_VISIBILIDADE_LISTA);
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("hoje", hoje);

        if (filtro.area() != null) {
            where.append(" AND f.area = :area");
            params.put("area", filtro.area());
        }
        if (filtro.modalidade() != null) {
            where.append(" AND t.modalidade = :modalidade");
            params.put("modalidade", filtro.modalidade());
        }
        if (filtro.q() != null) {
            where.append("""
                     AND (LOWER(f.titulo) LIKE :q ESCAPE '!'
                       OR LOWER(f.area) LIKE :q ESCAPE '!'
                       OR LOWER(o.cidade) LIKE :q ESCAPE '!'
                       OR LOWER(o.nome) LIKE :q ESCAPE '!')
                    """);
            params.put("q", "%" + escaparLike(filtro.q().toLowerCase(Locale.ROOT)) + "%");
        }

        String whereSql = where.toString();
        long total = contar(whereSql, params);
        long offset = (long) filtro.page() * filtro.size();
        List<ItemCatalogoResponse> itens = offset >= total
                ? List.of()
                : listarItens(whereSql, params, usuarioId, filtro.size(), offset);

        return new CatalogoResponse(itens, listarAreas(hoje), total, filtro.page(), filtro.size());
    }

    private long contar(String whereSql, Map<String, Object> params) {
        Long total = jdbc.sql("""
                SELECT COUNT(*)
                FROM turmas t
                JOIN formacoes f ON f.id = t.formacao_id
                JOIN organizacoes o ON o.id = f.organizacao_id
                """ + whereSql)
                .params(params)
                .query(Long.class)
                .single();
        return total != null ? total : 0L;
    }

    private List<ItemCatalogoResponse> listarItens(
            String whereSql,
            Map<String, Object> params,
            Long usuarioId,
            int limit,
            long offset
    ) {
        Map<String, Object> queryParams = new LinkedHashMap<>(params);
        queryParams.put("usuarioId", usuarioId);
        queryParams.put("limit", limit);
        queryParams.put("offset", offset);

        return jdbc.sql(SELECT_ITEM_BASE + whereSql + "\n" + """
                ORDER BY t.inicio ASC, t.id ASC
                LIMIT :limit OFFSET :offset
                """)
                .params(queryParams)
                .query(ITEM_MAPPER)
                .list();
    }

    private List<String> listarAreas(LocalDate hoje) {
        return jdbc.sql("""
                SELECT DISTINCT f.area
                FROM turmas t
                JOIN formacoes f ON f.id = t.formacao_id
                JOIN organizacoes o ON o.id = f.organizacao_id
                """ + FILTRO_VISIBILIDADE_LISTA + """
                ORDER BY f.area ASC
                """)
                .param("hoje", hoje)
                .query(String.class)
                .list();
    }

    public Optional<ItemCatalogoResponse> buscarDetalhe(long turmaId, Long usuarioId) {
        return jdbc.sql(SELECT_ITEM_BASE + """
                WHERE t.id = :turmaId
                  AND o.status = 'APROVADA'
                  AND t.status <> 'CANCELADA'
                """)
                .param("turmaId", turmaId)
                .param("usuarioId", usuarioId)
                .query(ITEM_MAPPER)
                .optional();
    }

    static String escaparLike(String texto) {
        return texto
                .replace("!", "!!")
                .replace("%", "!%")
                .replace("_", "!_");
    }
}
