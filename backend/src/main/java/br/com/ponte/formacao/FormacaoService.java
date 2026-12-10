package br.com.ponte.formacao;

import br.com.ponte.formacao.dto.FormacaoResponse;
import br.com.ponte.formacao.dto.SalvarFormacaoCommand;
import br.com.ponte.organizacao.OrganizacaoService;
import br.com.ponte.organizacao.StatusOrganizacao;
import br.com.ponte.seguranca.UsuarioAutenticado;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class FormacaoService {
    private final FormacaoRepository repository;
    private final OrganizacaoService organizacaoService;

    public FormacaoService(FormacaoRepository repository, OrganizacaoService organizacaoService) {
        this.repository = repository;
        this.organizacaoService = organizacaoService;
    }

    public List<FormacaoResponse> listar(UsuarioAutenticado usuario) {
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO) {
            return usuario.organizacaoId() != null
                    ? repository.listarPorOrganizacao(usuario.organizacaoId())
                    : List.of();
        }
        return repository.listarTodas();
    }

    public FormacaoResponse buscar(long id, UsuarioAutenticado usuario) {
        FormacaoResponse encontrada = repository.buscarPorId(id).orElseThrow(FormacaoService::ausente);
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO
                && !encontrada.organizacaoId().equals(usuario.organizacaoId())) {
            throw proibido("Você só pode consultar formações da sua organização.");
        }
        return encontrada;
    }

    public FormacaoResponse criar(
            SalvarFormacaoCommand cmd,
            UsuarioAutenticado usuario,
            StatusOrganizacao statusRevalidado
    ) {
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO
                && !cmd.organizacaoId().equals(usuario.organizacaoId())) {
            throw proibido("Você só pode criar formações para a sua organização.");
        }
        organizacaoService.exigirAtivaParaEscrita(usuario, statusRevalidado);
        long id = repository.inserir(cmd);
        return repository.buscarPorId(id).orElseThrow(FormacaoService::ausente);
    }

    @Transactional
    public void alterar(
            long id,
            SalvarFormacaoCommand cmd,
            UsuarioAutenticado usuario,
            StatusOrganizacao statusRevalidado
    ) {
        long donoAtual = repository.buscarOrganizacaoIdParaAtualizacao(id)
                .orElseThrow(FormacaoService::ausente);
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO) {
            if (!Long.valueOf(donoAtual).equals(usuario.organizacaoId())
                    || !cmd.organizacaoId().equals(usuario.organizacaoId())) {
                throw proibido("Você só pode alterar formações da sua organização.");
            }
        }
        organizacaoService.exigirAtivaParaEscrita(usuario, statusRevalidado);
        if (repository.atualizar(id, cmd) == 0) {
            throw ausente();
        }
    }

    @Transactional
    public void excluir(long id, UsuarioAutenticado usuario, StatusOrganizacao statusRevalidado) {
        long donoAtual = repository.buscarOrganizacaoIdParaAtualizacao(id)
                .orElseThrow(FormacaoService::ausente);
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO
                && !Long.valueOf(donoAtual).equals(usuario.organizacaoId())) {
            throw proibido("Você só pode excluir formações da sua organização.");
        }
        organizacaoService.exigirAtivaParaEscrita(usuario, statusRevalidado);
        if (repository.excluir(id) == 0) {
            throw ausente();
        }
    }

    public void exigirDonoFormacao(long formacaoId, Long organizacaoId) {
        Long dono = repository.buscarOrganizacaoId(formacaoId).orElse(null);
        if (dono == null || !dono.equals(organizacaoId)) {
            throw proibido("Você só pode gerenciar turmas vinculadas à sua organização.");
        }
    }

    private static ResponseStatusException ausente() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Registro não encontrado.");
    }

    private static ResponseStatusException proibido(String mensagem) {
        return new ResponseStatusException(HttpStatus.FORBIDDEN, mensagem);
    }
}
