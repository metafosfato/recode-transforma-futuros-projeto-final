package br.com.ponte.catalogo;

import br.com.ponte.catalogo.dto.CatalogoFiltroQuery;
import br.com.ponte.catalogo.dto.CatalogoResponse;
import br.com.ponte.catalogo.dto.ItemCatalogoResponse;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/catalogo")
public class CatalogoPublicoController {
    private final CatalogoPublicoService service;

    public CatalogoPublicoController(CatalogoPublicoService service) {
        this.service = service;
    }

    @GetMapping
    CatalogoResponse listar(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String area,
            @RequestParam(required = false) String modalidade,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "24") int size,
            Authentication auth
    ) {
        return service.listar(new CatalogoFiltroQuery(q, area, modalidade, page, size), auth);
    }

    @GetMapping("/{turmaId}")
    ItemCatalogoResponse detalhe(@PathVariable long turmaId, Authentication auth) {
        return service.detalhe(turmaId, auth);
    }
}
