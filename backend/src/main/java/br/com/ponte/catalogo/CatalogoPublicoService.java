package br.com.ponte.catalogo;

import br.com.ponte.seguranca.AutenticacaoContexto;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
public class CatalogoPublicoService {
    private static final Set<String> MODALIDADES_VALIDAS = Set.of("ONLINE", "PRESENCIAL", "HIBRIDA");

    private final CatalogoPublicoRepository repository;
    private final Clock clock;

    public CatalogoPublicoService(CatalogoPublicoRepository repository, Clock clock) {
        this.repository = repository;
        this.clock = clock;
    }

    public CatalogoResponse listar(CatalogoFiltroQuery filtro, Authentication auth) {
        int pagina = filtro.page();
        int tamanho = filtro.size();
        Long usuarioId = AutenticacaoContexto.alunoIdOuNulo(auth);
        LocalDate hoje = LocalDate.now(clock);

        StringBuilder where = new StringBuilder("""
                WHERE o.status = 'APROVADA'
                  AND t.inicio >= :hoje
                  AND t.status <> 'CANCELADA'
                """);
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("hoje", hoje);

        if (filtro.area() != null) {
            where.append(" AND f.area = :area");
            params.put("area", filtro.area());
        }
        if (filtro.modalidade() != null) {
            if (!MODALIDADES_VALIDAS.contains(filtro.modalidade())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Modalidade inválida.");
            }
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
        long total = repository.contar(whereSql, params);
        long offset = (long) pagina * tamanho;

        List<ItemCatalogoResponse> itens = (total == 0 || offset >= total)
                ? List.of()
                : repository.listarItens(whereSql, params, usuarioId, tamanho, offset);

        List<String> areas = repository.listarAreas(hoje);
        return new CatalogoResponse(itens, areas, total, pagina, tamanho);
    }

    public ItemCatalogoResponse detalhe(long turmaId, Authentication auth) {
        Long usuarioId = AutenticacaoContexto.alunoIdOuNulo(auth);
        return repository.buscarDetalhe(turmaId, usuarioId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Turma não encontrada."));
    }

    public static String escaparLike(String texto) {
        return texto
                .replace("!", "!!")
                .replace("%", "!%")
                .replace("_", "!_");
    }
}
