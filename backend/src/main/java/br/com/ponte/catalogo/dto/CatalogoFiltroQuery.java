package br.com.ponte.catalogo.dto;

import br.com.ponte.compartilhado.NormalizacaoTexto;

import java.util.Locale;

public record CatalogoFiltroQuery(
        String q,
        String area,
        String modalidade,
        int page,
        int size
) {
    public CatalogoFiltroQuery {
        q = NormalizacaoTexto.stripOrNull(q);
        area = NormalizacaoTexto.stripOrNull(area);
        String modLimpa = NormalizacaoTexto.stripOrNull(modalidade);
        modalidade = modLimpa != null ? modLimpa.toUpperCase(Locale.ROOT) : null;
        page = Math.max(0, page);
        size = Math.min(100, Math.max(1, size));
    }
}
