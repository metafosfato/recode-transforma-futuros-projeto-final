package br.com.ponte.organizacao;

import br.com.ponte.organizacao.dto.AlterarStatusOrganizacaoCommand;
import br.com.ponte.organizacao.dto.OrganizacaoResponse;
import br.com.ponte.organizacao.dto.SalvarOrganizacaoCommand;
import br.com.ponte.seguranca.AutenticacaoContexto;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/api/organizacoes")
public class OrganizacaoController {
    private final OrganizacaoService service;

    public OrganizacaoController(OrganizacaoService service) {
        this.service = service;
    }

    @GetMapping
    List<OrganizacaoResponse> listar(Authentication auth) {
        return service.listar(AutenticacaoContexto.exigirUsuario(auth));
    }

    @GetMapping("/{id}")
    OrganizacaoResponse buscar(@PathVariable long id, Authentication auth) {
        return service.buscar(id, AutenticacaoContexto.exigirUsuario(auth));
    }

    @PostMapping
    ResponseEntity<OrganizacaoResponse> criar(@Valid @RequestBody SalvarOrganizacaoCommand dados, Authentication auth) {
        OrganizacaoResponse criada = service.criar(dados, AutenticacaoContexto.exigirUsuario(auth));
        return ResponseEntity.created(URI.create("/api/organizacoes/" + criada.id())).body(criada);
    }

    @PutMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void alterar(
            @PathVariable long id,
            @Valid @RequestBody SalvarOrganizacaoCommand dados,
            Authentication auth
    ) {
        service.alterar(id, dados, AutenticacaoContexto.exigirUsuario(auth));
    }

    @PatchMapping("/{id}/status")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void alterarStatus(
            @PathVariable long id,
            @Valid @RequestBody AlterarStatusOrganizacaoCommand dados,
            Authentication auth
    ) {
        service.alterarStatus(id, dados, AutenticacaoContexto.exigirUsuario(auth));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void excluir(@PathVariable long id, Authentication auth) {
        service.excluir(id, AutenticacaoContexto.exigirUsuario(auth));
    }
}
