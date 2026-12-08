package br.com.ponte.auth.dto;

public record SessaoResponse(boolean autenticado, PerfilUsuarioResponse usuario) {}
