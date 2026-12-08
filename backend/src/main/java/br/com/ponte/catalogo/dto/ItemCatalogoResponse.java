package br.com.ponte.catalogo.dto;

import java.time.LocalDate;

public record ItemCatalogoResponse(
        long id,
        long formacaoId,
        long organizacaoId,
        String titulo,
        String area,
        String descricao,
        int cargaHoraria,
        LocalDate inicio,
        String horario,
        String localAula,
        String modalidade,
        int vagas,
        int vagasDisponiveis,
        String status,
        String organizacaoNome,
        String organizacaoCidade,
        String organizacaoEmail,
        String organizacaoTelefone,
        boolean inscrito,
        Long inscricaoId
) {}
