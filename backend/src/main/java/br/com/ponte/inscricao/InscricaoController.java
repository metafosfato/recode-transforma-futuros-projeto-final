package br.com.ponte.inscricao;

import br.com.ponte.inscricao.dto.InscricaoCriadaResponse;
import br.com.ponte.inscricao.dto.InscritoTurmaResponse;
import br.com.ponte.inscricao.dto.MinhaInscricaoResponse;
import br.com.ponte.organizacao.StatusOrganizacao;
import br.com.ponte.seguranca.AutenticacaoContexto;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.util.List;

import static br.com.ponte.seguranca.RevalidacaoSessaoFilter.ATTR_ORG_STATUS;

@RestController
@RequestMapping("/api")
public class InscricaoController {
    private final InscricaoService service;

    public InscricaoController(InscricaoService service) {
        this.service = service;
    }

    @PostMapping("/turmas/{turmaId}/inscricoes")
    ResponseEntity<InscricaoCriadaResponse> inscrever(@PathVariable long turmaId, Authentication auth) {
        InscricaoCriadaResponse criada = service.inscrever(turmaId, AutenticacaoContexto.exigirAluno(auth));
        return ResponseEntity.created(URI.create("/api/inscricoes/" + criada.id())).body(criada);
    }

    @DeleteMapping("/inscricoes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void cancelar(@PathVariable long id, Authentication auth) {
        service.cancelar(id, AutenticacaoContexto.exigirAluno(auth));
    }

    @GetMapping("/minhas-inscricoes")
    List<MinhaInscricaoResponse> minhasInscricoes(Authentication auth) {
        return service.minhasInscricoes(AutenticacaoContexto.exigirAluno(auth));
    }

    @GetMapping("/turmas/{turmaId}/inscricoes")
    List<InscritoTurmaResponse> inscritosDaTurma(
            @PathVariable long turmaId,
            Authentication auth,
            @RequestAttribute(name = ATTR_ORG_STATUS, required = false) StatusOrganizacao statusRevalidado
    ) {
        return service.inscritosDaTurma(turmaId, AutenticacaoContexto.exigirUsuario(auth), statusRevalidado);
    }
}
