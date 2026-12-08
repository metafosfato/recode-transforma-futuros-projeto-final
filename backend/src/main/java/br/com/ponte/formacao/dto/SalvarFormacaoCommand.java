package br.com.ponte.formacao.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record SalvarFormacaoCommand(
        Long id,
        @NotNull @Positive Long organizacaoId,
        @NotBlank @Size(max = 150) String titulo,
        @NotBlank @Size(max = 80) String area,
        @NotBlank @Size(max = 600) String descricao,
        @NotNull @Positive @Max(1000) Integer cargaHoraria
) {
    public SalvarFormacaoCommand {
        if (titulo != null) {
            titulo = titulo.strip();
        }
        if (area != null) {
            area = area.strip();
        }
        if (descricao != null) {
            descricao = descricao.strip();
        }
    }
}
