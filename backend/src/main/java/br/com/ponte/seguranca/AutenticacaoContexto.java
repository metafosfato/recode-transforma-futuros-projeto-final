package br.com.ponte.seguranca;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.server.ResponseStatusException;

public final class AutenticacaoContexto {
    private AutenticacaoContexto() {}

    public static UsuarioAutenticado exigirUsuario(Authentication auth) {
        if (auth == null || !(auth.getPrincipal() instanceof UsuarioAutenticado usuario)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Faça login para continuar.");
        }
        return usuario;
    }

    public static UsuarioAutenticado exigirAdmin(Authentication auth, String mensagem) {
        UsuarioAutenticado usuario = exigirUsuario(auth);
        if (usuario.papel() != UsuarioAutenticado.Papel.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, mensagem);
        }
        return usuario;
    }

    public static UsuarioAutenticado exigirAluno(Authentication auth) {
        UsuarioAutenticado usuario = exigirUsuario(auth);
        if (usuario.papel() != UsuarioAutenticado.Papel.ALUNO) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Apenas contas de aluno podem realizar inscrições.");
        }
        return usuario;
    }

    public static Long alunoIdOuNulo(Authentication auth) {
        if (auth != null
                && auth.getPrincipal() instanceof UsuarioAutenticado usuario
                && usuario.papel() == UsuarioAutenticado.Papel.ALUNO) {
            return usuario.id();
        }
        return null;
    }
}
