package br.com.ponte.seguranca;

import br.com.ponte.infraestrutura.jdbc.JdbcMappers;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.function.Function;

public class RevalidacaoSessaoFilter extends OncePerRequestFilter {
    static final String ATTR_ORG_STATUS = RevalidacaoSessaoFilter.class.getName() + ".ORG_STATUS";

    private static final RowMapper<EstadoUsuario> ESTADO_MAPPER = (rs, rowNum) -> new EstadoUsuario(
            rs.getLong("id"),
            rs.getString("nome"),
            rs.getString("email"),
            UsuarioAutenticado.Papel.valueOf(rs.getString("papel")),
            JdbcMappers.getNullableLong(rs, "organizacao_id"),
            rs.getBoolean("ativo"),
            rs.getString("organizacao_status")
    );

    public record EstadoUsuario(
            long id,
            String nome,
            String email,
            UsuarioAutenticado.Papel papel,
            Long organizacaoId,
            boolean ativo,
            String organizacaoStatus
    ) {}

    private final Function<Long, Optional<EstadoUsuario>> buscadorUsuario;
    private final SecurityContextRepository contextRepo;

    public RevalidacaoSessaoFilter(JdbcClient jdbc, SecurityContextRepository contextRepo) {
        this.buscadorUsuario = id -> buscarNoBanco(jdbc, id);
        this.contextRepo = contextRepo;
    }

    private RevalidacaoSessaoFilter(
            Function<Long, Optional<EstadoUsuario>> buscadorUsuario,
            SecurityContextRepository contextRepo
    ) {
        this.buscadorUsuario = buscadorUsuario;
        this.contextRepo = contextRepo;
    }

    public static RevalidacaoSessaoFilter comBuscador(
            Function<Long, Optional<EstadoUsuario>> buscadorUsuario,
            SecurityContextRepository contextRepo
    ) {
        return new RevalidacaoSessaoFilter(buscadorUsuario, contextRepo);
    }

    public static String statusOrganizacao(HttpServletRequest request) {
        Object valor = request != null ? request.getAttribute(ATTR_ORG_STATUS) : null;
        return valor instanceof String texto ? texto : null;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain chain
    ) throws ServletException, IOException {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof UsuarioAutenticado atual)) {
            chain.doFilter(request, response);
            return;
        }

        EstadoUsuario estado = buscadorUsuario.apply(atual.id()).orElse(null);
        if (estado == null || !estado.ativo()) {
            SecurityContextHolder.clearContext();
            var sessao = request.getSession(false);
            if (sessao != null) {
                sessao.invalidate();
            }
            chain.doFilter(request, response);
            return;
        }

        if (estado.organizacaoStatus() != null) {
            request.setAttribute(ATTR_ORG_STATUS, estado.organizacaoStatus());
        }

        boolean mudou = !Objects.equals(atual.nome(), estado.nome())
                || !Objects.equals(atual.email(), estado.email())
                || atual.papel() != estado.papel()
                || !Objects.equals(atual.organizacaoId(), estado.organizacaoId());

        if (mudou) {
            var principal = new UsuarioAutenticado(
                    estado.id(),
                    estado.nome(),
                    estado.email(),
                    estado.papel(),
                    estado.organizacaoId()
            );
            var authorities = List.of(new SimpleGrantedAuthority("ROLE_" + estado.papel().name()));
            var novoToken = UsernamePasswordAuthenticationToken.authenticated(principal, null, authorities);
            SecurityContext novoContexto = SecurityContextHolder.createEmptyContext();
            novoContexto.setAuthentication(novoToken);
            SecurityContextHolder.setContext(novoContexto);
            contextRepo.saveContext(novoContexto, request, response);
        }

        chain.doFilter(request, response);
    }

    private static Optional<EstadoUsuario> buscarNoBanco(JdbcClient jdbc, long id) {
        return jdbc.sql("""
                SELECT u.id, u.nome, u.email, u.papel, u.organizacao_id, u.ativo,
                       o.status AS organizacao_status
                FROM usuarios u
                LEFT JOIN organizacoes o ON o.id = u.organizacao_id
                WHERE u.id = :id
                """)
                .param("id", id)
                .query(ESTADO_MAPPER)
                .optional();
    }
}
