package br.com.ponte.catalogo;

import java.util.List;

public record CatalogoResponse(
        List<ItemCatalogoResponse> itens,
        List<String> areas,
        long total,
        int page,
        int size
) {}
