package br.com.ponte.catalogo;

import br.com.ponte.compartilhado.JdbcMappers;

import java.util.Locale;

public record CatalogoFiltroQuery(
        String q,
        String area,
        String modalidade,
        int page,
        int size
) {
    public CatalogoFiltroQuery {
        q = JdbcMappers.stripOrNull(q);
        area = JdbcMappers.stripOrNull(area);
        String modLimpa = JdbcMappers.stripOrNull(modalidade);
        modalidade = modLimpa != null ? modLimpa.toUpperCase(Locale.ROOT) : null;
        page = Math.max(0, page);
        size = Math.min(100, Math.max(1, size));
    }
}
