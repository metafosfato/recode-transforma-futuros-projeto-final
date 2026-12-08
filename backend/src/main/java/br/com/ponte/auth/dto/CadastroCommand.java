package br.com.ponte.auth.dto;

import br.com.ponte.auth.TipoCadastro;
import br.com.ponte.compartilhado.NormalizacaoTexto;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.Locale;

public record CadastroCommand(
        @NotBlank @Size(max = 120) String nome,
        @NotBlank @Email @Size(max = 180) String email,
        @NotBlank @Size(min = 6, max = 100) String senha,
        @NotNull TipoCadastro tipo,
        @Size(max = 120) String organizacaoNome,
        @Size(max = 120) String cidade,
        @Size(max = 30) String telefone
) {
    public CadastroCommand {
        if (nome != null) {
            nome = nome.strip();
        }
        if (email != null) {
            email = email.strip().toLowerCase(Locale.ROOT);
        }
        if (organizacaoNome != null) {
            organizacaoNome = organizacaoNome.strip();
        }
        if (cidade != null) {
            cidade = cidade.strip();
        }
        telefone = NormalizacaoTexto.stripOrNull(telefone);
    }
}
