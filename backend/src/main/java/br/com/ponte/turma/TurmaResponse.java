package br.com.ponte.turma;

import java.time.LocalDate;

public record TurmaResponse(
        Long id,
        Long formacaoId,
        LocalDate inicio,
        String horario,
        String localAula,
        Modalidade modalidade,
        Integer vagas,
        StatusTurma status,
        Integer vagasDisponiveis
) {}
