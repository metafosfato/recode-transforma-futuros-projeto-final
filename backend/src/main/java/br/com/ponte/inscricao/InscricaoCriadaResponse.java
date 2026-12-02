package br.com.ponte.inscricao;

public record InscricaoCriadaResponse(
        long id,
        long turmaId,
        String status,
        int vagasDisponiveis
) {}
