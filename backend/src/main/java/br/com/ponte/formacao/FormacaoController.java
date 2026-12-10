package br.com.ponte.formacao;

import br.com.ponte.formacao.dto.FormacaoResponse;
import br.com.ponte.formacao.dto.SalvarFormacaoCommand;
import br.com.ponte.organizacao.StatusOrganizacao;
import br.com.ponte.seguranca.AutenticacaoContexto;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.util.List;

import static br.com.ponte.seguranca.RevalidacaoSessaoFilter.ATTR_ORG_STATUS;

@RestController
@RequestMapping("/api/formacoes")
public class FormacaoController {
    private final FormacaoService service;

    public FormacaoController(FormacaoService service) {
        this.service = service;
    }

    @GetMapping
    List<FormacaoResponse> listar(Authentication auth) {
        return service.listar(AutenticacaoContexto.exigirUsuario(auth));
    }

    @GetMapping("/{id}")
    FormacaoResponse buscar(@PathVariable long id, Authentication auth) {
        return service.buscar(id, AutenticacaoContexto.exigirUsuario(auth));
    }

    @PostMapping
    ResponseEntity<FormacaoResponse> criar(
            @Valid @RequestBody SalvarFormacaoCommand dados,
            Authentication auth,
            @RequestAttribute(name = ATTR_ORG_STATUS, required = false) StatusOrganizacao statusRevalidado
    ) {
        FormacaoResponse criada = service.criar(dados, AutenticacaoContexto.exigirUsuario(auth), statusRevalidado);
        return ResponseEntity.created(URI.create("/api/formacoes/" + criada.id())).body(criada);
    }

    @PutMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void alterar(
            @PathVariable long id,
            @Valid @RequestBody SalvarFormacaoCommand dados,
            Authentication auth,
            @RequestAttribute(name = ATTR_ORG_STATUS, required = false) StatusOrganizacao statusRevalidado
    ) {
        service.alterar(id, dados, AutenticacaoContexto.exigirUsuario(auth), statusRevalidado);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void excluir(
            @PathVariable long id,
            Authentication auth,
            @RequestAttribute(name = ATTR_ORG_STATUS, required = false) StatusOrganizacao statusRevalidado
    ) {
        service.excluir(id, AutenticacaoContexto.exigirUsuario(auth), statusRevalidado);
    }
}
