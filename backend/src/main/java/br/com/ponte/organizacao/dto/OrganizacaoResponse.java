package br.com.ponte.organizacao.dto;

import br.com.ponte.organizacao.StatusOrganizacao;

public record OrganizacaoResponse(
        Long id,
        String nome,
        String cidade,
        String email,
        String telefone,
        StatusOrganizacao status
) {}
