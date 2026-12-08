package br.com.ponte.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.Locale;

public record LoginCommand(
        @NotBlank @Email @Size(max = 180) String email,
        @NotBlank @Size(max = 100) String senha
) {
    public LoginCommand {
        if (email != null) {
            email = email.strip().toLowerCase(Locale.ROOT);
        }
    }
}
