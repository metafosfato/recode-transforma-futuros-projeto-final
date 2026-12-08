package br.com.ponte.formacao.dto;

public record FormacaoResponse(
        Long id,
        Long organizacaoId,
        String titulo,
        String area,
        String descricao,
        Integer cargaHoraria
) {}
