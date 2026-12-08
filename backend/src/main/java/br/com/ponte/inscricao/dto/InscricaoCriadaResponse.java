package br.com.ponte.inscricao.dto;

public record InscricaoCriadaResponse(
        long id,
        long turmaId,
        String status,
        int vagasDisponiveis
) {}
