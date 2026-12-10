package br.com.ponte;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@RestController
@RequestMapping("/api/catalogo")
public class CatalogoPublicoController {
    private final JdbcClient jdbc;
    private final Clock clock;

    public CatalogoPublicoController(JdbcClient jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    public record ItemCatalogo(
            long id,
            long formacaoId,
            long organizacaoId,
            String titulo,
            String area,
            String descricao,
            int cargaHoraria,
            LocalDate inicio,
            String horario,
            String localAula,
            String modalidade,
            int vagas,
            int vagasDisponiveis,
            String status,
            String organizacaoNome,
            String organizacaoCidade,
            String organizacaoEmail,
            String organizacaoTelefone,
            boolean inscrito,
            Long inscricaoId
    ) {}

    public record CatalogoResponse(
            List<ItemCatalogo> itens,
            List<String> areas,
            long total,
            int page,
            int size
    ) {}

    @GetMapping
    CatalogoResponse listar(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String area,
            @RequestParam(required = false) String modalidade,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "24") int size,
            Authentication auth
    ) {
        int pagina = Math.max(0, page);
        int tamanho = Math.min(100, Math.max(1, size));
        Long usuarioId = alunoId(auth);
        LocalDate hoje = LocalDate.now(clock);

        StringBuilder where = new StringBuilder("""
                WHERE o.status = 'APROVADA'
                  AND t.inicio >= :hoje
                  AND t.status <> 'CANCELADA'
                """);
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("hoje", hoje);

        if (area != null && !area.isBlank()) {
            where.append(" AND f.area = :area");
            params.put("area", area.strip());
        }
        if (modalidade != null && !modalidade.isBlank()) {
            String mod = modalidade.strip().toUpperCase(Locale.ROOT);
            if (!List.of("ONLINE", "PRESENCIAL", "HIBRIDA").contains(mod)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Modalidade inválida.");
            }
            where.append(" AND t.modalidade = :modalidade");
            params.put("modalidade", mod);
        }
        if (q != null && !q.isBlank()) {
            where.append("""
                     AND (LOWER(f.titulo) LIKE :q ESCAPE '!'
                       OR LOWER(f.area) LIKE :q ESCAPE '!'
                       OR LOWER(o.cidade) LIKE :q ESCAPE '!'
                       OR LOWER(o.nome) LIKE :q ESCAPE '!')
                    """);
            params.put("q", "%" + escaparLike(q.strip().toLowerCase(Locale.ROOT)) + "%");
        }

        long total = jdbc.sql("""
                SELECT COUNT(*)
                FROM turmas t
                JOIN formacoes f ON f.id = t.formacao_id
                JOIN organizacoes o ON o.id = f.organizacao_id
                """ + where)
                .params(params)
                .query(Long.class)
                .single();

        Map<String, Object> queryParams = new LinkedHashMap<>(params);
        queryParams.put("usuarioId", usuarioId);
        queryParams.put("limit", tamanho);
        queryParams.put("offset", (long) pagina * tamanho);

        List<ItemCatalogo> itens = jdbc.sql("""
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
                """ + where + "\n" + """
                ORDER BY t.inicio ASC, t.id ASC
                LIMIT :limit OFFSET :offset
                """)
                .params(queryParams)
                .query(ItemCatalogo.class)
                .list();

        List<String> areas = jdbc.sql("""
                SELECT DISTINCT f.area
                FROM turmas t
                JOIN formacoes f ON f.id = t.formacao_id
                JOIN organizacoes o ON o.id = f.organizacao_id
                WHERE o.status = 'APROVADA'
                  AND t.inicio >= :hoje
                  AND t.status <> 'CANCELADA'
                ORDER BY f.area ASC
                """)
                .param("hoje", hoje)
                .query(String.class)
                .list();

        return new CatalogoResponse(itens, areas, total, pagina, tamanho);
    }

    @GetMapping("/{turmaId}")
    ItemCatalogo detalhe(@PathVariable long turmaId, Authentication auth) {
        Long usuarioId = alunoId(auth);
        return jdbc.sql("""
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
                WHERE t.id = :turmaId
                  AND o.status = 'APROVADA'
                  AND t.status <> 'CANCELADA'
                """)
                .param("turmaId", turmaId)
                .param("usuarioId", usuarioId)
                .query(ItemCatalogo.class)
                .optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Turma não encontrada."));
    }

    static String escaparLike(String texto) {
        return texto
                .replace("!", "!!")
                .replace("%", "!%")
                .replace("_", "!_");
    }

    private static Long alunoId(Authentication auth) {
        if (auth != null && auth.getPrincipal() instanceof UsuarioAutenticado u
                && u.papel() == UsuarioAutenticado.Papel.ALUNO) {
            return u.id();
        }
        return null;
    }
}
