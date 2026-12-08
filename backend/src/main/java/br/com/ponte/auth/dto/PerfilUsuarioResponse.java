package br.com.ponte.auth.dto;

import br.com.ponte.seguranca.UsuarioAutenticado;

public record PerfilUsuarioResponse(
        long id,
        String nome,
        String email,
        UsuarioAutenticado.Papel papel,
        Long organizacaoId,
        String organizacaoNome,
        String organizacaoStatus
) {}
