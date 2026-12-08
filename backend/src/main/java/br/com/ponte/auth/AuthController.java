package br.com.ponte.auth;

import br.com.ponte.auth.dto.CadastroCommand;
import br.com.ponte.auth.dto.LoginCommand;
import br.com.ponte.auth.dto.SessaoResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService service;

    public AuthController(AuthService service) {
        this.service = service;
    }

    @GetMapping("/me")
    SessaoResponse me(Authentication auth) {
        return service.me(auth);
    }

    @GetMapping("/csrf")
    CsrfToken csrf(CsrfToken token) {
        return token;
    }

    @PostMapping("/login")
    SessaoResponse login(
            @Valid @RequestBody LoginCommand dados,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        return service.login(dados, request, response);
    }

    @PostMapping("/cadastro")
    ResponseEntity<SessaoResponse> cadastro(
            @Valid @RequestBody CadastroCommand dados,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.cadastro(dados, request, response));
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void logout(HttpServletRequest request) {
        service.logout(request);
    }
}
