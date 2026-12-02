package br.com.ponte.auth;

public record SessaoResponse(boolean autenticado, PerfilUsuarioResponse usuario) {}
