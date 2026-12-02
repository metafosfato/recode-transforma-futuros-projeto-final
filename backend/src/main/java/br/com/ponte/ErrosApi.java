package br.com.ponte;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.Map;

@RestControllerAdvice
class ErrosApi {
    static class ErroCampoException extends RuntimeException {
        private final HttpStatus status;
        private final Map<String, String> campos;

        ErroCampoException(HttpStatus status, String mensagem, Map<String, String> campos) {
            super(mensagem);
            this.status = status;
            this.campos = campos;
        }

        HttpStatus getStatus() {
            return status;
        }

        Map<String, String> getCampos() {
            return campos;
        }
    }

    static class LimiteTaxaException extends RuntimeException {
        private final long retryAfterSegundos;

        LimiteTaxaException(long retryAfterSegundos, String mensagem) {
            super(mensagem);
            this.retryAfterSegundos = retryAfterSegundos;
        }

        long getRetryAfterSegundos() {
            return retryAfterSegundos;
        }
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    Map<String, Object> validacaoInvalida(MethodArgumentNotValidException ex) {
        Map<String, String> campos = new LinkedHashMap<>();
        for (FieldError err : ex.getBindingResult().getFieldErrors()) {
            campos.putIfAbsent(err.getField(), err.getDefaultMessage() != null
                    ? err.getDefaultMessage()
                    : "Valor inválido.");
        }
        return Map.of(
                "mensagem", "Confira os campos obrigatórios e os formatos informados.",
                "campos", campos
        );
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    Map<String, String> corpoInvalido() {
        return Map.of("mensagem", "Confira os campos obrigatórios e os formatos informados.");
    }

    @ExceptionHandler(ErroCampoException.class)
    ResponseEntity<Map<String, Object>> erroCampo(ErroCampoException erro) {
        return ResponseEntity.status(erro.getStatus())
                .body(Map.of(
                        "mensagem", erro.getMessage(),
                        "campos", erro.getCampos()
                ));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    Map<String, String> vinculoInvalido() {
        return Map.of("mensagem", "Confira os vínculos. Um registro vinculado precisa ser desvinculado antes da exclusão.");
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<Map<String, String>> erroDaOperacao(ResponseStatusException erro) {
        String mensagem = erro.getReason() != null ? erro.getReason() : "Não foi possível concluir a operação.";
        return ResponseEntity.status(erro.getStatusCode())
                .body(Map.of("mensagem", mensagem));
    }

    @ExceptionHandler(LimiteTaxaException.class)
    ResponseEntity<Map<String, String>> limiteTaxa(LimiteTaxaException erro) {
        long espera = Math.max(1L, erro.getRetryAfterSegundos());
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .header("Retry-After", Long.toString(espera))
                .body(Map.of("mensagem", erro.getMessage()));
    }
}
