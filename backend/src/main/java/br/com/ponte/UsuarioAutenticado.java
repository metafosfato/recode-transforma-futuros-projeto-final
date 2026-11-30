package br.com.ponte;

import java.io.Serial;
import java.io.Serializable;

public record UsuarioAutenticado(
        long id,
        String nome,
        String email,
        Papel papel,
        Long organizacaoId
) implements Serializable {
    @Serial
    private static final long serialVersionUID = 1L;

    public enum Papel {
        ALUNO, ORGANIZACAO, ADMIN
    }
}
