package br.com.ponte.organizacao;

public record OrganizacaoResponse(
        Long id,
        String nome,
        String cidade,
        String email,
        String telefone,
        StatusOrganizacao status
) {}
