package br.com.ponte.formacao;

public record FormacaoResponse(
        Long id,
        Long organizacaoId,
        String titulo,
        String area,
        String descricao,
        Integer cargaHoraria
) {}
