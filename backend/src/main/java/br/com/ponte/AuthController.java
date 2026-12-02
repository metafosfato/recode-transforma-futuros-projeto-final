package br.com.ponte;

import br.com.ponte.LimitadorTaxaAuth.ResultadoLogin;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final JdbcClient jdbc;
    private final PasswordEncoder encoder;
    private final SecurityContextRepository contextRepo;
    private final CsrfTokenRepository csrfTokens;
    private final LimitadorTaxaAuth limitador;
    private final String dummyHash;

    public AuthController(
            JdbcClient jdbc,
            PasswordEncoder encoder,
            SecurityContextRepository contextRepo,
            CsrfTokenRepository csrfTokens,
            LimitadorTaxaAuth limitador
    ) {
        this.jdbc = jdbc;
        this.encoder = encoder;
        this.contextRepo = contextRepo;
        this.csrfTokens = csrfTokens;
        this.limitador = limitador;
        this.dummyHash = encoder.encode("ponte-timing-dummy-hash");
    }

    public enum TipoCadastro { ALUNO, ORGANIZACAO }

    public record LoginRequest(
            @NotBlank @Email @Size(max = 180) String email,
            @NotBlank @Size(max = 100) String senha
    ) {}

    public record CadastroRequest(
            @NotBlank @Size(max = 120) String nome,
            @NotBlank @Email @Size(max = 180) String email,
            @NotBlank @Size(min = 6, max = 100) String senha,
            @NotNull TipoCadastro tipo,
            @Size(max = 120) String organizacaoNome,
            @Size(max = 120) String cidade,
            @Size(max = 30) String telefone
    ) {}

    public record PerfilUsuario(
            long id,
            String nome,
            String email,
            UsuarioAutenticado.Papel papel,
            Long organizacaoId,
            String organizacaoNome,
            String organizacaoStatus
    ) {}

    public record SessaoResponse(boolean autenticado, PerfilUsuario usuario) {}

    private record UsuarioBanco(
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

    @GetMapping("/me")
    SessaoResponse me(Authentication auth) {
        if (auth == null || !(auth.getPrincipal() instanceof UsuarioAutenticado autenticado)) {
            return new SessaoResponse(false, null);
        }
        return buscarPerfilPorId(autenticado.id())
                .filter(UsuarioBanco::ativo)
                .map(u -> new SessaoResponse(true, toPerfil(u)))
                .orElseGet(() -> new SessaoResponse(false, null));
    }

    @GetMapping("/csrf")
    CsrfToken csrf(CsrfToken token) {
        return token;
    }

    @PostMapping("/login")
    SessaoResponse login(@Valid @RequestBody LoginRequest dados, HttpServletRequest request, HttpServletResponse response) {
        String email = dados.email().strip().toLowerCase(Locale.ROOT);
        String ip = request.getRemoteAddr();
        var espera = limitador.reservarLogin(ip, email);
        if (espera.isPresent()) {
            throw new ErrosApi.LimiteTaxaException(
                    espera.getAsLong(),
                    "Muitas tentativas de login. Aguarde alguns minutos e tente novamente."
            );
        }

        ResultadoLogin resultado = ResultadoLogin.ABORTADO;
        try {
            UsuarioBanco usuario = jdbc.sql("""
                    SELECT u.id, u.nome, u.email, u.senha_hash, u.papel, u.organizacao_id, u.ativo,
                           o.nome AS organizacao_nome, o.status AS organizacao_status
                    FROM usuarios u
                    LEFT JOIN organizacoes o ON o.id = u.organizacao_id
                    WHERE u.email = :email
                    """)
                    .param("email", email)
                    .query(UsuarioBanco.class)
                    .optional()
                    .orElse(null);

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

    @PostMapping("/cadastro")
    @Transactional
    ResponseEntity<SessaoResponse> cadastro(
            @Valid @RequestBody CadastroRequest dados,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        var espera = limitador.consumirCadastro(request.getRemoteAddr());
        if (espera.isPresent()) {
            throw new ErrosApi.LimiteTaxaException(
                    espera.getAsLong(),
                    "Muitas tentativas de cadastro. Aguarde alguns minutos e tente novamente."
            );
        }

        String email = dados.email().strip().toLowerCase(Locale.ROOT);
        String nome = dados.nome().strip();

        Integer existente = jdbc.sql("SELECT COUNT(*) FROM usuarios WHERE email = :email")
                .param("email", email)
                .query(Integer.class)
                .single();
        if (existente != null && existente > 0) {
            throw new ErrosApi.ErroCampoException(
                    HttpStatus.CONFLICT,
                    "Já existe uma conta cadastrada com este e-mail.",
                    Map.of("email", "Este e-mail já está em uso.")
            );
        }

        Long organizacaoId = null;
        UsuarioAutenticado.Papel papel = dados.tipo() == TipoCadastro.ORGANIZACAO
                ? UsuarioAutenticado.Papel.ORGANIZACAO
                : UsuarioAutenticado.Papel.ALUNO;

        if (papel == UsuarioAutenticado.Papel.ORGANIZACAO) {
            Map<String, String> erros = new LinkedHashMap<>();
            String orgNome = dados.organizacaoNome() != null ? dados.organizacaoNome().strip() : "";
            String cidade = dados.cidade() != null ? dados.cidade().strip() : "";
            String telefone = dados.telefone() != null && !dados.telefone().isBlank() ? dados.telefone().strip() : null;

            if (orgNome.isEmpty()) erros.put("organizacaoNome", "Informe o nome da organização.");
            if (cidade.isEmpty()) erros.put("cidade", "Informe a cidade da organização.");
            if (!erros.isEmpty()) {
                throw new ErrosApi.ErroCampoException(
                        HttpStatus.BAD_REQUEST,
                        "Confira os campos obrigatórios e os formatos informados.",
                        erros
                );
            }

            var orgKeys = new GeneratedKeyHolder();
            jdbc.sql("""
                    INSERT INTO organizacoes (nome, cidade, email, telefone, status)
                    VALUES (:nome, :cidade, :email, :telefone, 'PENDENTE')
                    """)
                    .param("nome", orgNome)
                    .param("cidade", cidade)
                    .param("email", email)
                    .param("telefone", telefone)
                    .update(orgKeys, "id");
            organizacaoId = orgKeys.getKey().longValue();
        }

        var userKeys = new GeneratedKeyHolder();
        try {
            jdbc.sql("""
                    INSERT INTO usuarios (nome, email, senha_hash, papel, organizacao_id, ativo)
                    VALUES (:nome, :email, :senhaHash, :papel, :organizacaoId, TRUE)
                    """)
                    .param("nome", nome)
                    .param("email", email)
                    .param("senhaHash", encoder.encode(dados.senha()))
                    .param("papel", papel.name())
                    .param("organizacaoId", organizacaoId)
                    .update(userKeys, "id");
        } catch (DuplicateKeyException ex) {
            throw new ErrosApi.ErroCampoException(
                    HttpStatus.CONFLICT,
                    "Já existe uma conta cadastrada com este e-mail.",
                    Map.of("email", "Este e-mail já está em uso.")
            );
        }
        long userId = userKeys.getKey().longValue();

        UsuarioBanco criado = buscarPerfilPorId(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Erro ao criar conta."));
        autenticarSessao(criado, request, response);
        return ResponseEntity.status(HttpStatus.CREATED).body(new SessaoResponse(true, toPerfil(criado)));
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void logout(HttpServletRequest request) {
        SecurityContextHolder.clearContext();
        var session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
    }

    private java.util.Optional<UsuarioBanco> buscarPerfilPorId(long id) {
        return jdbc.sql("""
                SELECT u.id, u.nome, u.email, u.senha_hash, u.papel, u.organizacao_id, u.ativo,
                       o.nome AS organizacao_nome, o.status AS organizacao_status
                FROM usuarios u
                LEFT JOIN organizacoes o ON o.id = u.organizacao_id
                WHERE u.id = :id
                """)
                .param("id", id)
                .query(UsuarioBanco.class)
                .optional();
    }

    private void autenticarSessao(UsuarioBanco u, HttpServletRequest request, HttpServletResponse response) {
        if (request.getSession(false) != null) request.changeSessionId();
        csrfTokens.saveToken(null, request, response);
        var principal = new UsuarioAutenticado(u.id(), u.nome(), u.email(), u.papel(), u.organizacaoId());
        var authorities = List.of(new SimpleGrantedAuthority("ROLE_" + u.papel().name()));
        var authToken = UsernamePasswordAuthenticationToken.authenticated(principal, null, authorities);
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authToken);
        SecurityContextHolder.setContext(context);
        contextRepo.saveContext(context, request, response);
    }

    private static PerfilUsuario toPerfil(UsuarioBanco u) {
        return new PerfilUsuario(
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
