package br.com.ponte.turma.dto;

import br.com.ponte.compartilhado.NormalizacaoTexto;
import br.com.ponte.turma.Modalidade;
import br.com.ponte.turma.StatusTurma;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record SalvarTurmaCommand(
        Long id,
        @NotNull @Positive Long formacaoId,
        @NotNull LocalDate inicio,
        @NotBlank @Size(max = 100) String horario,
        @Size(max = 200) String localAula,
        @NotNull Modalidade modalidade,
        @NotNull @Positive @Max(500) Integer vagas,
        StatusTurma status
) {
    public SalvarTurmaCommand {
        if (horario != null) {
            horario = horario.strip();
        }
        localAula = NormalizacaoTexto.stripOrNull(localAula);
    }
}
