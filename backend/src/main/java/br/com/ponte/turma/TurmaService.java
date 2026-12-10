package br.com.ponte.turma;

import br.com.ponte.compartilhado.ErroCampoException;
import br.com.ponte.formacao.FormacaoService;
import br.com.ponte.organizacao.OrganizacaoService;
import br.com.ponte.organizacao.StatusOrganizacao;
import br.com.ponte.seguranca.UsuarioAutenticado;
import br.com.ponte.turma.TurmaRepository.TurmaEdicao;
import br.com.ponte.turma.dto.SalvarTurmaCommand;
import br.com.ponte.turma.dto.TurmaResponse;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@Service
public class TurmaService {
    private final TurmaRepository repository;
    private final FormacaoService formacaoService;
    private final OrganizacaoService organizacaoService;

    public TurmaService(
            TurmaRepository repository,
            FormacaoService formacaoService,
            OrganizacaoService organizacaoService
    ) {
        this.repository = repository;
        this.formacaoService = formacaoService;
        this.organizacaoService = organizacaoService;
    }

    public List<TurmaResponse> listar(UsuarioAutenticado usuario) {
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO) {
            return usuario.organizacaoId() != null
                    ? repository.listarPorOrganizacao(usuario.organizacaoId())
                    : List.of();
        }
        return repository.listarTodas();
    }

    public TurmaResponse buscar(long id, UsuarioAutenticado usuario) {
        TurmaResponse encontrada = repository.buscarPorId(id).orElseThrow(TurmaService::ausente);
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO) {
            formacaoService.exigirDonoFormacao(encontrada.formacaoId(), usuario.organizacaoId());
        }
        return encontrada;
    }

    public TurmaResponse criar(
            SalvarTurmaCommand cmd,
            UsuarioAutenticado usuario,
            StatusOrganizacao statusRevalidado
    ) {
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO) {
            formacaoService.exigirDonoFormacao(cmd.formacaoId(), usuario.organizacaoId());
        }
        organizacaoService.exigirAtivaParaEscrita(usuario, statusRevalidado);
        validarLocalAula(cmd);
        StatusTurma status = cmd.status() != null ? cmd.status() : StatusTurma.ABERTA;
        long id = repository.inserir(cmd, status);
        return repository.buscarPorId(id).orElseThrow(TurmaService::ausente);
    }

    @Transactional
    public void alterar(
            long id,
            SalvarTurmaCommand cmd,
            UsuarioAutenticado usuario,
            StatusOrganizacao statusRevalidado
    ) {
        organizacaoService.exigirAtivaParaEscrita(usuario, statusRevalidado);
        // A edição precisa usar a mesma trava da reserva de vagas.
        TurmaEdicao atual = repository.buscarParaEdicaoComTrava(id).orElseThrow(TurmaService::ausente);
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO) {
            formacaoService.exigirDonoFormacao(atual.formacaoId(), usuario.organizacaoId());
            formacaoService.exigirDonoFormacao(cmd.formacaoId(), usuario.organizacaoId());
        }
        validarLocalAula(cmd);

        int confirmadas = repository.contarInscricoesConfirmadas(id);
        if (cmd.vagas() < confirmadas) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Informe pelo menos " + confirmadas + " vagas para manter as inscrições confirmadas."
            );
        }
        StatusTurma statusFinal = cmd.status() != null ? cmd.status() : atual.status();
        if (statusFinal != StatusTurma.CANCELADA) {
            statusFinal = confirmadas >= cmd.vagas() ? StatusTurma.LOTADA : StatusTurma.ABERTA;
        }

        if (repository.atualizar(id, cmd, statusFinal) == 0) {
            throw ausente();
        }
    }

    @Transactional
    public void excluir(long id, UsuarioAutenticado usuario, StatusOrganizacao statusRevalidado) {
        organizacaoService.exigirAtivaParaEscrita(usuario, statusRevalidado);
        long formacaoId = repository.buscarFormacaoIdComTrava(id).orElseThrow(TurmaService::ausente);
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO) {
            formacaoService.exigirDonoFormacao(formacaoId, usuario.organizacaoId());
        }
        if (repository.contarInscricoesConfirmadas(id) > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Não é possível excluir uma turma com alunos inscritos.");
        }
        repository.excluirInscricoesCanceladas(id);
        if (repository.excluir(id) == 0) {
            throw ausente();
        }
    }

    private static void validarLocalAula(SalvarTurmaCommand cmd) {
        if ((cmd.modalidade() == Modalidade.PRESENCIAL || cmd.modalidade() == Modalidade.HIBRIDA)
                && (cmd.localAula() == null || cmd.localAula().isBlank())) {
            throw new ErroCampoException(
                    HttpStatus.BAD_REQUEST,
                    "Informe o local da aula para turmas presenciais ou híbridas.",
                    Map.of("localAula", "Informe o local da aula.")
            );
        }
    }

    private static ResponseStatusException ausente() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Registro não encontrado.");
    }
}
