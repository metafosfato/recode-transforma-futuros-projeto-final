package br.com.ponte.compartilhado;

public class LimiteTaxaException extends RuntimeException {
    private final long retryAfterSegundos;

    public LimiteTaxaException(long retryAfterSegundos, String mensagem) {
        super(mensagem);
        this.retryAfterSegundos = retryAfterSegundos;
    }

    public long getRetryAfterSegundos() {
        return retryAfterSegundos;
    }
}
