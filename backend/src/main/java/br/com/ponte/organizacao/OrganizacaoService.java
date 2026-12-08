package br.com.ponte.organizacao;

import br.com.ponte.compartilhado.ErroCampoException;
import br.com.ponte.organizacao.dto.AlterarStatusOrganizacaoCommand;
import br.com.ponte.organizacao.dto.OrganizacaoResponse;
import br.com.ponte.organizacao.dto.SalvarOrganizacaoCommand;
import br.com.ponte.seguranca.RevalidacaoSessaoFilter;
import br.com.ponte.seguranca.UsuarioAutenticado;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@Service
public class OrganizacaoService {
    private static final String ORGANIZACAO_SOMENTE_LEITURA =
            "Organizações suspensas ficam em modo somente leitura e não podem alterar cadastros.";
    private static final String EMAIL_EM_USO = "Este e-mail já está em uso.";

    private final OrganizacaoRepository repository;

    public OrganizacaoService(OrganizacaoRepository repository) {
        this.repository = repository;
    }

    public List<OrganizacaoResponse> listar(UsuarioAutenticado usuario) {
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO) {
            return usuario.organizacaoId() != null
                    ? repository.listarPorId(usuario.organizacaoId())
                    : List.of();
        }
        return repository.listarTodas();
    }

    public OrganizacaoResponse buscar(long id, UsuarioAutenticado usuario) {
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO
                && !Long.valueOf(id).equals(usuario.organizacaoId())) {
            throw proibido("Você só pode consultar os dados da sua organização.");
        }
        return repository.buscarPorId(id).orElseThrow(OrganizacaoService::ausente);
    }

    public OrganizacaoResponse criar(SalvarOrganizacaoCommand cmd, UsuarioAutenticado usuario) {
        exigirAdmin(usuario, "Apenas administradores podem cadastrar novas organizações.");
        StatusOrganizacao status = cmd.status() != null ? cmd.status() : StatusOrganizacao.APROVADA;
        try {
            long id = repository.inserir(cmd, status);
            return repository.buscarPorId(id).orElseThrow(OrganizacaoService::ausente);
        } catch (DuplicateKeyException ex) {
            throw conflitoEmail();
        }
    }

    @Transactional
    public void alterar(long id, SalvarOrganizacaoCommand cmd, UsuarioAutenticado usuario) {
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO) {
            if (!Long.valueOf(id).equals(usuario.organizacaoId())) {
                throw proibido("Você só pode editar os dados da sua organização.");
            }
            StatusOrganizacao status = repository.buscarStatusParaAtualizacao(id)
                    .orElseThrow(OrganizacaoService::ausente);
            if (status == StatusOrganizacao.SUSPENSA) {
                throw proibido(ORGANIZACAO_SOMENTE_LEITURA);
            }
        }
        StatusOrganizacao statusFinal = usuario.papel() == UsuarioAutenticado.Papel.ADMIN ? cmd.status() : null;
        try {
            if (repository.atualizar(id, cmd, statusFinal) == 0) {
                throw ausente();
            }
        } catch (DuplicateKeyException ex) {
            throw conflitoEmail();
        }
    }

    public void alterarStatus(long id, AlterarStatusOrganizacaoCommand cmd, UsuarioAutenticado usuario) {
        exigirAdmin(usuario, "Apenas administradores podem moderar organizações.");
        if (repository.atualizarStatus(id, cmd.status()) == 0) {
            throw ausente();
        }
    }

    public void excluir(long id, UsuarioAutenticado usuario) {
        exigirAdmin(usuario, "Apenas administradores podem excluir organizações.");
        if (repository.excluir(id) == 0) {
            throw ausente();
        }
    }

    public void exigirAtivaParaEscrita(UsuarioAutenticado usuario, HttpServletRequest request) {
        if (usuario.papel() != UsuarioAutenticado.Papel.ORGANIZACAO) {
            return;
        }
        String status = RevalidacaoSessaoFilter.statusOrganizacao(request);
        if (status == null && usuario.organizacaoId() != null) {
            status = repository.buscarStatusTexto(usuario.organizacaoId()).orElse(null);
        }
        if ("SUSPENSA".equals(status)) {
            throw proibido(ORGANIZACAO_SOMENTE_LEITURA);
        }
    }

    private static void exigirAdmin(UsuarioAutenticado usuario, String mensagem) {
        if (usuario.papel() != UsuarioAutenticado.Papel.ADMIN) {
            throw proibido(mensagem);
        }
    }

    private static ErroCampoException conflitoEmail() {
        return new ErroCampoException(
                HttpStatus.CONFLICT,
                "Já existe uma organização cadastrada com este e-mail.",
                Map.of("email", EMAIL_EM_USO)
        );
    }

    private static ResponseStatusException ausente() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Registro não encontrado.");
    }

    private static ResponseStatusException proibido(String mensagem) {
        return new ResponseStatusException(HttpStatus.FORBIDDEN, mensagem);
    }
}
