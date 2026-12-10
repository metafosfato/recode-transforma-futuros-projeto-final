package br.com.ponte.turma;

import br.com.ponte.organizacao.StatusOrganizacao;
import br.com.ponte.seguranca.AutenticacaoContexto;
import br.com.ponte.turma.dto.SalvarTurmaCommand;
import br.com.ponte.turma.dto.TurmaResponse;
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
@RequestMapping("/api/turmas")
public class TurmaController {
    private final TurmaService service;

    public TurmaController(TurmaService service) {
        this.service = service;
    }

    @GetMapping
    List<TurmaResponse> listar(Authentication auth) {
        return service.listar(AutenticacaoContexto.exigirUsuario(auth));
    }

    @GetMapping("/{id}")
    TurmaResponse buscar(@PathVariable long id, Authentication auth) {
        return service.buscar(id, AutenticacaoContexto.exigirUsuario(auth));
    }

    @PostMapping
    ResponseEntity<TurmaResponse> criar(
            @Valid @RequestBody SalvarTurmaCommand dados,
            Authentication auth,
            @RequestAttribute(name = ATTR_ORG_STATUS, required = false) StatusOrganizacao statusRevalidado
    ) {
        TurmaResponse criada = service.criar(dados, AutenticacaoContexto.exigirUsuario(auth), statusRevalidado);
        return ResponseEntity.created(URI.create("/api/turmas/" + criada.id())).body(criada);
    }

    @PutMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void alterar(
            @PathVariable long id,
            @Valid @RequestBody SalvarTurmaCommand dados,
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
