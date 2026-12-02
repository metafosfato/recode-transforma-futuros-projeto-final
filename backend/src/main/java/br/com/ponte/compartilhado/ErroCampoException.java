package br.com.ponte.compartilhado;

import org.springframework.http.HttpStatus;

import java.util.Map;

public class ErroCampoException extends RuntimeException {
    private final HttpStatus status;
    private final Map<String, String> campos;

    public ErroCampoException(HttpStatus status, String mensagem, Map<String, String> campos) {
        super(mensagem);
        this.status = status;
        this.campos = campos == null ? Map.of() : Map.copyOf(campos);
    }

    public HttpStatus getStatus() {
        return status;
    }

    public Map<String, String> getCampos() {
        return campos;
    }
}
