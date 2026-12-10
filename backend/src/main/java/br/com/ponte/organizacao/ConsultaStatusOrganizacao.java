package br.com.ponte.organizacao;

import br.com.ponte.seguranca.UsuarioAutenticado;
import org.springframework.stereotype.Component;

@Component
public class ConsultaStatusOrganizacao {
    private final OrganizacaoRepository repository;

    public ConsultaStatusOrganizacao(OrganizacaoRepository repository) {
        this.repository = repository;
    }

    public boolean estaSuspensa(UsuarioAutenticado usuario, StatusOrganizacao statusRevalidado) {
        if (usuario.papel() != UsuarioAutenticado.Papel.ORGANIZACAO) {
            return false;
        }
        if (statusRevalidado != null) {
            return statusRevalidado == StatusOrganizacao.SUSPENSA;
        }
        Long organizacaoId = usuario.organizacaoId();
        return organizacaoId != null
                && repository.buscarStatus(organizacaoId).orElse(null) == StatusOrganizacao.SUSPENSA;
    }
}
