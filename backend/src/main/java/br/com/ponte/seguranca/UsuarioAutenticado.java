package br.com.ponte.seguranca;

import java.io.Serial;
import java.io.Serializable;
import java.security.Principal;

public record UsuarioAutenticado(
        long id,
        String nome,
        String email,
        Papel papel,
        Long organizacaoId
) implements Principal, Serializable {
    @Serial
    private static final long serialVersionUID = 1L;

    @Override
    public String getName() {
        return Long.toString(id);
    }

    public enum Papel {
        ALUNO, ORGANIZACAO, ADMIN
    }
}
