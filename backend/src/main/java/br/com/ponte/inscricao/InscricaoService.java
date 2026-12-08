package br.com.ponte.inscricao;

import br.com.ponte.inscricao.InscricaoRepository.InscricaoExistente;
import br.com.ponte.inscricao.InscricaoRepository.TurmaBloqueio;
import br.com.ponte.inscricao.dto.InscricaoCriadaResponse;
import br.com.ponte.inscricao.dto.InscritoTurmaResponse;
import br.com.ponte.inscricao.dto.MinhaInscricaoResponse;
import br.com.ponte.organizacao.OrganizacaoRepository;
import br.com.ponte.seguranca.RevalidacaoSessaoFilter;
import br.com.ponte.seguranca.UsuarioAutenticado;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;

@Service
public class InscricaoService {
    private final InscricaoRepository repository;
    private final OrganizacaoRepository organizacaoRepository;
    private final Clock clock;

    public InscricaoService(
            InscricaoRepository repository,
            OrganizacaoRepository organizacaoRepository,
            Clock clock
    ) {
        this.repository = repository;
        this.organizacaoRepository = organizacaoRepository;
        this.clock = clock;
    }

    @Transactional
    public InscricaoCriadaResponse inscrever(long turmaId, UsuarioAutenticado aluno) {
        TurmaBloqueio turma = repository.travarTurma(turmaId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Turma não encontrada."));

        if (!"APROVADA".equals(turma.orgStatus())
                || "CANCELADA".equals(turma.status())
                || turma.inicio().isBefore(LocalDate.now(clock))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esta turma não está aberta para inscrições.");
        }

        InscricaoExistente existente = repository.buscarPorTurmaEUsuario(turmaId, aluno.id()).orElse(null);
        if (existente != null && "CONFIRMADA".equals(existente.status())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Você já está inscrito nesta turma.");
        }

        int confirmadas = repository.contarConfirmadas(turmaId);
        if (confirmadas >= turma.vagas()) {
            repository.marcarTurmaLotadaSeAberta(turmaId);
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esta turma já atingiu o limite de vagas.");
        }

        long inscricaoId;
        if (existente != null) {
            if (repository.reativarInscricao(existente.id()) == 0) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Inscrição não encontrada.");
            }
            inscricaoId = existente.id();
        } else {
            inscricaoId = repository.inserirConfirmada(turmaId, aluno.id());
        }

        int restantes = Math.max(0, turma.vagas() - (confirmadas + 1));
        if (restantes == 0 && repository.marcarTurmaLotada(turmaId) == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Turma não encontrada.");
        }

        return new InscricaoCriadaResponse(inscricaoId, turmaId, "CONFIRMADA", restantes);
    }

    @Transactional
    public void cancelar(long id, UsuarioAutenticado aluno) {
        InscricaoExistente inscricao = repository.buscarPorId(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Inscrição não encontrada."));

        if (inscricao.usuarioId() != aluno.id()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Você não pode cancelar a inscrição de outro usuário.");
        }
        if (!"CONFIRMADA".equals(inscricao.status())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Inscrição não encontrada.");
        }

        TurmaBloqueio turma = repository.travarTurma(inscricao.turmaId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Turma não encontrada."));

        int atualizadas = repository.cancelarConfirmada(id, aluno.id());
        if (atualizadas == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Inscrição não encontrada.");
        }

        int confirmadas = repository.contarConfirmadas(inscricao.turmaId());
        if ("LOTADA".equals(turma.status()) && confirmadas < turma.vagas()) {
            repository.reabrirTurmaSeLotada(inscricao.turmaId());
        }
    }

    public List<MinhaInscricaoResponse> minhasInscricoes(UsuarioAutenticado aluno) {
        return repository.listarPorUsuario(aluno.id());
    }

    public List<InscritoTurmaResponse> inscritosDaTurma(
            long turmaId,
            UsuarioAutenticado usuario,
            HttpServletRequest request
    ) {
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO) {
            String orgStatus = RevalidacaoSessaoFilter.statusOrganizacao(request);
            if (orgStatus == null && usuario.organizacaoId() != null) {
                orgStatus = organizacaoRepository.buscarStatusTexto(usuario.organizacaoId()).orElse(null);
            }
            if ("SUSPENSA".equals(orgStatus)) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Organizações suspensas não podem consultar a lista de inscritos."
                );
            }
        }
        long dono = repository.buscarDonoDaTurma(turmaId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Turma não encontrada."));

        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO && !Long.valueOf(dono).equals(usuario.organizacaoId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Você só pode ver inscritos de turmas da sua organização.");
        }

        return repository.listarInscritosDaTurma(turmaId);
    }
}
