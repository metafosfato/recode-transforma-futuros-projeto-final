package br.com.ponte.inscricao.dto;

import java.sql.Timestamp;

public record InscritoTurmaResponse(
        long id,
        long usuarioId,
        String nome,
        String email,
        String status,
        Timestamp criadoEm
) {}
