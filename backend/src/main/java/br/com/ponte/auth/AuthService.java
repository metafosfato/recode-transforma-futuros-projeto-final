package br.com.ponte.auth;

import br.com.ponte.auth.AuthRepository.UsuarioBanco;
import br.com.ponte.auth.LimitadorTaxaAuth.ResultadoLogin;
import br.com.ponte.auth.dto.CadastroCommand;
import br.com.ponte.auth.dto.LoginCommand;
import br.com.ponte.auth.dto.PerfilUsuarioResponse;
import br.com.ponte.auth.dto.SessaoResponse;
import br.com.ponte.compartilhado.ErroCampoException;
import br.com.ponte.seguranca.UsuarioAutenticado;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class AuthService {
    private static final String EMAIL_EM_USO = "Este e-mail já está em uso.";

    private final AuthRepository repository;
    private final PasswordEncoder encoder;
    private final SecurityContextRepository contextRepo;
    private final CsrfTokenRepository csrfTokens;
    private final LimitadorTaxaAuth limitador;
    private final String dummyHash;

    public AuthService(
            AuthRepository repository,
            PasswordEncoder encoder,
            SecurityContextRepository contextRepo,
            CsrfTokenRepository csrfTokens,
            LimitadorTaxaAuth limitador
    ) {
        this.repository = repository;
        this.encoder = encoder;
        this.contextRepo = contextRepo;
        this.csrfTokens = csrfTokens;
        this.limitador = limitador;
        this.dummyHash = encoder.encode("ponte-timing-dummy-hash");
    }

    public SessaoResponse me(Authentication auth) {
        if (auth == null || !(auth.getPrincipal() instanceof UsuarioAutenticado autenticado)) {
            return new SessaoResponse(false, null);
        }
        return repository.buscarPorId(autenticado.id())
                .filter(UsuarioBanco::ativo)
                .map(u -> new SessaoResponse(true, toPerfil(u)))
                .orElseGet(() -> new SessaoResponse(false, null));
    }

    public SessaoResponse login(LoginCommand dados, HttpServletRequest request, HttpServletResponse response) {
        String email = dados.email();
        String ip = request.getRemoteAddr();
        var espera = limitador.reservarLogin(ip, email);
        if (espera.isPresent()) {
            throw new LimiteTaxaException(
                    espera.getAsLong(),
                    "Muitas tentativas de login. Aguarde alguns minutos e tente novamente."
            );
        }

        ResultadoLogin resultado = ResultadoLogin.ABORTADO;
        try {
            UsuarioBanco usuario = repository.buscarPorEmail(email).orElse(null);
            boolean ativo = usuario != null && usuario.ativo();
            boolean senhaConfere = encoder.matches(dados.senha(), ativo ? usuario.senhaHash() : dummyHash);
            if (!ativo || !senhaConfere) {
                resultado = ResultadoLogin.FALHA;
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "E-mail ou senha inválidos.");
            }
            resultado = ResultadoLogin.SUCESSO;
            autenticarSessao(usuario, request, response);
            return new SessaoResponse(true, toPerfil(usuario));
        } finally {
            limitador.concluirLogin(ip, email, resultado);
        }
    }

    @Transactional
    public SessaoResponse cadastro(
            CadastroCommand dados,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        var espera = limitador.consumirCadastro(request.getRemoteAddr());
        if (espera.isPresent()) {
            throw new LimiteTaxaException(
                    espera.getAsLong(),
                    "Muitas tentativas de cadastro. Aguarde alguns minutos e tente novamente."
            );
        }

        String email = dados.email();
        if (repository.existeUsuarioPorEmail(email)) {
            throw conflitoEmail("Já existe uma conta cadastrada com este e-mail.");
        }

        Long organizacaoId = null;
        UsuarioAutenticado.Papel papel = dados.tipo() == TipoCadastro.ORGANIZACAO
                ? UsuarioAutenticado.Papel.ORGANIZACAO
                : UsuarioAutenticado.Papel.ALUNO;

        if (papel == UsuarioAutenticado.Papel.ORGANIZACAO) {
            Map<String, String> erros = new LinkedHashMap<>();
            String orgNome = dados.organizacaoNome() != null ? dados.organizacaoNome() : "";
            String cidade = dados.cidade() != null ? dados.cidade() : "";

            if (orgNome.isEmpty()) erros.put("organizacaoNome", "Informe o nome da organização.");
            if (cidade.isEmpty()) erros.put("cidade", "Informe a cidade da organização.");
            if (!erros.isEmpty()) {
                throw new ErroCampoException(
                        HttpStatus.BAD_REQUEST,
                        "Confira os campos obrigatórios e os formatos informados.",
                        erros
                );
            }
            if (repository.existeOrganizacaoPorEmail(email)) {
                throw conflitoEmail("Já existe uma organização cadastrada com este e-mail.");
            }
            try {
                organizacaoId = repository.inserirOrganizacaoPendente(orgNome, cidade, email, dados.telefone());
            } catch (DuplicateKeyException ex) {
                throw conflitoEmail("Já existe uma organização cadastrada com este e-mail.");
            }
        }

        long userId;
        try {
            userId = repository.inserirUsuario(
                    dados.nome(),
                    email,
                    encoder.encode(dados.senha()),
                    papel,
                    organizacaoId
            );
        } catch (DuplicateKeyException ex) {
            throw conflitoEmail("Já existe uma conta cadastrada com este e-mail.");
        }

        UsuarioBanco criado = repository.buscarPorId(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Erro ao criar conta."));
        autenticarSessao(criado, request, response);
        return new SessaoResponse(true, toPerfil(criado));
    }

    public void logout(HttpServletRequest request) {
        SecurityContextHolder.clearContext();
        var session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
    }

    private void autenticarSessao(UsuarioBanco u, HttpServletRequest request, HttpServletResponse response) {
        if (request.getSession(false) != null) {
            request.changeSessionId();
        }
        csrfTokens.saveToken(null, request, response);
        var principal = new UsuarioAutenticado(u.id(), u.nome(), u.email(), u.papel(), u.organizacaoId());
        var authorities = List.of(new SimpleGrantedAuthority("ROLE_" + u.papel().name()));
        var authToken = UsernamePasswordAuthenticationToken.authenticated(principal, null, authorities);
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authToken);
        SecurityContextHolder.setContext(context);
        contextRepo.saveContext(context, request, response);
    }

    private static ErroCampoException conflitoEmail(String mensagem) {
        return new ErroCampoException(HttpStatus.CONFLICT, mensagem, Map.of("email", EMAIL_EM_USO));
    }

    private static PerfilUsuarioResponse toPerfil(UsuarioBanco u) {
        return new PerfilUsuarioResponse(
                u.id(),
                u.nome(),
                u.email(),
                u.papel(),
                u.organizacaoId(),
                u.organizacaoNome(),
                u.organizacaoStatus()
        );
    }
}
