package br.com.ponte.compartilhado;

public final class NormalizacaoTexto {
    private NormalizacaoTexto() {}

    public static String stripOrNull(String texto) {
        return texto != null && !texto.isBlank() ? texto.strip() : null;
    }
}
