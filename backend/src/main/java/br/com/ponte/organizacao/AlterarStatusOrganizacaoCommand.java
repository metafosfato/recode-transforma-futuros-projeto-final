package br.com.ponte.organizacao;

import jakarta.validation.constraints.NotNull;

public record AlterarStatusOrganizacaoCommand(@NotNull StatusOrganizacao status) {}
