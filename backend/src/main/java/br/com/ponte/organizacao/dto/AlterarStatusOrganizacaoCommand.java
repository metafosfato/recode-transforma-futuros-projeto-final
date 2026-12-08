package br.com.ponte.organizacao.dto;

import br.com.ponte.organizacao.StatusOrganizacao;
import jakarta.validation.constraints.NotNull;

public record AlterarStatusOrganizacaoCommand(@NotNull StatusOrganizacao status) {}
