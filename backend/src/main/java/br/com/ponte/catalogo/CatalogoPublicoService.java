package br.com.ponte.catalogo;

import br.com.ponte.catalogo.dto.CatalogoFiltroQuery;
import br.com.ponte.catalogo.dto.CatalogoResponse;
import br.com.ponte.catalogo.dto.ItemCatalogoResponse;
import br.com.ponte.seguranca.AutenticacaoContexto;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.LocalDate;
import java.util.Set;

@Service
public class CatalogoPublicoService {
    private static final Set<String> MODALIDADES_VALIDAS = Set.of("ONLINE", "PRESENCIAL", "HIBRIDA");

    private final CatalogoPublicoRepository repository;
    private final Clock clock;

    public CatalogoPublicoService(CatalogoPublicoRepository repository, Clock clock) {
        this.repository = repository;
        this.clock = clock;
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public CatalogoResponse listar(CatalogoFiltroQuery filtro, Authentication auth) {
        if (filtro.modalidade() != null && !MODALIDADES_VALIDAS.contains(filtro.modalidade())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Modalidade inválida.");
        }
        return repository.listar(filtro, LocalDate.now(clock), AutenticacaoContexto.alunoIdOuNulo(auth));
    }

    public ItemCatalogoResponse detalhe(long turmaId, Authentication auth) {
        Long usuarioId = AutenticacaoContexto.alunoIdOuNulo(auth);
        return repository.buscarDetalhe(turmaId, usuarioId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Turma não encontrada."));
    }
}
