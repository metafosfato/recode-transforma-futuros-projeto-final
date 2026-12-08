package br.com.ponte.infraestrutura.web;

import br.com.ponte.auth.LimiteTaxaException;
import br.com.ponte.compartilhado.ErroCampoException;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.exc.MismatchedInputException;

import java.util.LinkedHashMap;
import java.util.Map;

@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE)
public class ErrosApiAdvice {
    private static final String MENSAGEM_VALIDACAO = "Confira os campos obrigatórios e os formatos informados.";

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ProblemDetail> validacaoInvalida(MethodArgumentNotValidException ex) {
        Map<String, String> campos = new LinkedHashMap<>();
        for (FieldError err : ex.getBindingResult().getFieldErrors()) {
            campos.putIfAbsent(err.getField(), err.getDefaultMessage() != null
                    ? err.getDefaultMessage()
                    : "Valor inválido.");
        }
        return responder(HttpStatus.BAD_REQUEST, MENSAGEM_VALIDACAO, campos);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<ProblemDetail> corpoInvalido(HttpMessageNotReadableException ex) {
        Map<String, String> campos = extrairCamposDeLeitura(ex);
        return responder(HttpStatus.BAD_REQUEST, MENSAGEM_VALIDACAO, campos);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    ResponseEntity<ProblemDetail> parametroInvalido(MethodArgumentTypeMismatchException ex) {
        String nome = ex.getName();
        Map<String, String> campos = nome != null && !nome.isBlank()
                ? Map.of(nome, "Valor inválido.")
                : Map.of();
        return responder(HttpStatus.BAD_REQUEST, "Parâmetro inválido.", campos);
    }

    @ExceptionHandler(ErroCampoException.class)
    ResponseEntity<ProblemDetail> erroCampo(ErroCampoException erro) {
        return responder(erro.getStatus(), erro.getMessage(), erro.getCampos());
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<ProblemDetail> vinculoInvalido() {
        return responder(
                HttpStatus.CONFLICT,
                "Confira os vínculos. Um registro vinculado precisa ser desvinculado antes da exclusão.",
                Map.of()
        );
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<ProblemDetail> erroDaOperacao(ResponseStatusException erro) {
        String mensagem = erro.getReason() != null ? erro.getReason() : "Não foi possível concluir a operação.";
        return responder(erro.getStatusCode(), mensagem, Map.of());
    }

    @ExceptionHandler(LimiteTaxaException.class)
    ResponseEntity<ProblemDetail> limiteTaxa(LimiteTaxaException erro) {
        long espera = Math.max(1L, erro.getRetryAfterSegundos());
        ProblemDetail problem = construirProblem(HttpStatus.TOO_MANY_REQUESTS, erro.getMessage(), Map.of());
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .header("Retry-After", Long.toString(espera))
                .body(problem);
    }

    private static ResponseEntity<ProblemDetail> responder(
            HttpStatusCode status,
            String mensagem,
            Map<String, String> campos
    ) {
        return ResponseEntity.status(status).body(construirProblem(status, mensagem, campos));
    }

    private static ProblemDetail construirProblem(
            HttpStatusCode status,
            String mensagem,
            Map<String, String> campos
    ) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, mensagem);
        problem.setProperty("mensagem", mensagem);
        problem.setProperty("campos", campos == null ? Map.of() : Map.copyOf(campos));
        return problem;
    }

    private static Map<String, String> extrairCamposDeLeitura(HttpMessageNotReadableException ex) {
        Throwable causa = ex.getCause();
        while (causa != null && !(causa instanceof MismatchedInputException)) {
            causa = causa.getCause();
        }
        if (!(causa instanceof MismatchedInputException mie)) {
            return Map.of();
        }
        Map<String, String> campos = new LinkedHashMap<>();
        String detalhe = ehErroInteiro(mie)
                ? "Informe um número inteiro sem casas decimais."
                : "Informe um valor válido para este campo.";
        for (JacksonException.Reference ref : mie.getPath()) {
            if (ref.getPropertyName() != null && !ref.getPropertyName().isBlank()) {
                campos.putIfAbsent(ref.getPropertyName(), detalhe);
            }
        }
        return campos;
    }

    private static boolean ehErroInteiro(MismatchedInputException mie) {
        Class<?> alvo = mie.getTargetType();
        return alvo == Integer.class || alvo == int.class || alvo == Long.class || alvo == long.class;
    }
}
