package br.com.ponte.seguranca;

import jakarta.servlet.ServletException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;

import java.io.IOException;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

class RevalidacaoSessaoFilterTest {
    @AfterEach
    void limparContexto() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void requisicaoAnonimaNaoConsultaBanco() throws ServletException, IOException {
        var chamadas = new AtomicInteger();
        var repo = mock(SecurityContextRepository.class);
        var filtro = RevalidacaoSessaoFilter.comBuscador(id -> {
            chamadas.incrementAndGet();
            return Optional.empty();
        }, repo);

        var req = new MockHttpServletRequest("GET", "/api/catalogo");
        var res = new MockHttpServletResponse();
        filtro.doFilter(req, res, new MockFilterChain());

        assertEquals(0, chamadas.get());
        verify(repo, never()).saveContext(any(), any(), any());
    }

    @Test
    void usuarioAtivoSemMudancasPropagaStatusOrganizacao() throws ServletException, IOException {
        var principal = new UsuarioAutenticado(2L, "Equipe", "org@example.org", UsuarioAutenticado.Papel.ORGANIZACAO, 10L);
        definirAuth(principal);

        var repo = mock(SecurityContextRepository.class);
        var filtro = RevalidacaoSessaoFilter.comBuscador(
                id -> Optional.of(new RevalidacaoSessaoFilter.EstadoUsuario(
                        2L, "Equipe", "org@example.org", UsuarioAutenticado.Papel.ORGANIZACAO, 10L, true, "SUSPENSA"
                )),
                repo
        );

        var req = new MockHttpServletRequest("GET", "/api/organizacoes");
        var res = new MockHttpServletResponse();
        filtro.doFilter(req, res, new MockFilterChain());

        assertEquals("SUSPENSA", req.getAttribute(RevalidacaoSessaoFilter.ATTR_ORG_STATUS));
        assertNotNull(SecurityContextHolder.getContext().getAuthentication());
        verify(repo, never()).saveContext(any(), any(), any());
    }

    @Test
    void usuarioDesativadoLimpaContextoEInvalidaSessao() throws ServletException, IOException {
        var principal = new UsuarioAutenticado(3L, "Marina", "aluno@ponte.local", UsuarioAutenticado.Papel.ALUNO, null);
        definirAuth(principal);

        var repo = mock(SecurityContextRepository.class);
        var filtro = RevalidacaoSessaoFilter.comBuscador(
                id -> Optional.of(new RevalidacaoSessaoFilter.EstadoUsuario(
                        3L, "Marina", "aluno@ponte.local", UsuarioAutenticado.Papel.ALUNO, null, false, null
                )),
                repo
        );

        var req = new MockHttpServletRequest("GET", "/api/minhas-inscricoes");
        var sessao = req.getSession(true);
        assertNotNull(sessao);
        var res = new MockHttpServletResponse();
        filtro.doFilter(req, res, new MockFilterChain());

        assertNull(SecurityContextHolder.getContext().getAuthentication());
        assertNull(req.getSession(false));
        verify(repo, never()).saveContext(any(), any(), any());
    }

    @Test
    void usuarioPromovidoAtualizaContextoEPersisteNoRepositorio() throws ServletException, IOException {
        var principal = new UsuarioAutenticado(3L, "Marina", "aluno@ponte.local", UsuarioAutenticado.Papel.ALUNO, null);
        definirAuth(principal);

        var repo = mock(SecurityContextRepository.class);
        var filtro = RevalidacaoSessaoFilter.comBuscador(
                id -> Optional.of(new RevalidacaoSessaoFilter.EstadoUsuario(
                        3L, "Marina", "aluno@ponte.local", UsuarioAutenticado.Papel.ADMIN, null, true, null
                )),
                repo
        );

        var req = new MockHttpServletRequest("GET", "/api/organizacoes");
        var res = new MockHttpServletResponse();
        filtro.doFilter(req, res, new MockFilterChain());

        var authAtual = SecurityContextHolder.getContext().getAuthentication();
        assertNotNull(authAtual);
        var novoPrincipal = (UsuarioAutenticado) authAtual.getPrincipal();
        assertEquals(UsuarioAutenticado.Papel.ADMIN, novoPrincipal.papel());
        assertTrue(authAtual.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN")));
        assertFalse(authAtual.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_ALUNO")));
        verify(repo).saveContext(any(SecurityContext.class), any(), any());
    }

    private static void definirAuth(UsuarioAutenticado principal) {
        var token = UsernamePasswordAuthenticationToken.authenticated(
                principal,
                null,
                List.of(new SimpleGrantedAuthority("ROLE_" + principal.papel().name()))
        );
        var ctx = SecurityContextHolder.createEmptyContext();
        ctx.setAuthentication(token);
        SecurityContextHolder.setContext(ctx);
    }
}
