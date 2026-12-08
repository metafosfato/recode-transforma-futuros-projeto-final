package br.com.ponte.organizacao.dto;

import br.com.ponte.compartilhado.NormalizacaoTexto;
import br.com.ponte.organizacao.StatusOrganizacao;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.Locale;

public record SalvarOrganizacaoCommand(
        Long id,
        @NotBlank @Size(max = 120) String nome,
        @NotBlank @Size(max = 120) String cidade,
        @NotBlank @Email @Size(max = 180) String email,
        @Size(max = 30) String telefone,
        StatusOrganizacao status
) {
    public SalvarOrganizacaoCommand {
        if (nome != null) {
            nome = nome.strip();
        }
        if (cidade != null) {
            cidade = cidade.strip();
        }
        if (email != null) {
            email = email.strip().toLowerCase(Locale.ROOT);
        }
        telefone = NormalizacaoTexto.stripOrNull(telefone);
    }
}
