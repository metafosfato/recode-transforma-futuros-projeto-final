package br.com.ponte;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestControllerAdvice
class ErrosApi {
    @ExceptionHandler({MethodArgumentNotValidException.class, HttpMessageNotReadableException.class})
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    Map<String, String> dadosInvalidos() {
        return Map.of("mensagem", "Confira os campos obrigatórios e os formatos informados.");
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    Map<String, String> vinculoInvalido() {
        return Map.of("mensagem", "Confira os vínculos. Um registro vinculado precisa ser desvinculado antes da exclusão.");
    }

    @ExceptionHandler(ResponseStatusException.class)
    org.springframework.http.ResponseEntity<Map<String, String>> erroDaOperacao(ResponseStatusException erro) {
        return org.springframework.http.ResponseEntity.status(erro.getStatusCode())
                .body(Map.of("mensagem", erro.getReason()));
    }
}
