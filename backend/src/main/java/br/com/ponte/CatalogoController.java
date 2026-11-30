package br.com.ponte;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class CatalogoController {
    private final JdbcClient jdbc;

    public CatalogoController(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public record Organizacao(Long id, @NotBlank @Size(max = 120) String nome,
                             @NotBlank @Size(max = 120) String cidade,
                             @NotBlank @Email @Size(max = 180) String email) {}

    public record Formacao(Long id, @NotNull @Positive Long organizacaoId,
                          @NotBlank @Size(max = 150) String titulo,
                          @NotBlank @Size(max = 80) String area,
                          @NotBlank @Size(max = 600) String descricao,
                          @NotNull @Positive @Max(1000) Integer cargaHoraria) {}

    public enum Modalidade { ONLINE, PRESENCIAL, HIBRIDA }

    public record Turma(Long id, @NotNull @Positive Long formacaoId,
                       @NotNull LocalDate inicio, @NotNull Modalidade modalidade,
                       @NotNull @Positive @Max(500) Integer vagas) {}

    @GetMapping("/organizacoes")
    List<Organizacao> organizacoes() {
        return jdbc.sql("SELECT id, nome, cidade, email FROM organizacoes ORDER BY nome, id")
                .query(Organizacao.class).list();
    }

    @GetMapping("/organizacoes/{id}")
    Organizacao organizacao(@PathVariable long id) {
        return jdbc.sql("SELECT id, nome, cidade, email FROM organizacoes WHERE id = :id")
                .param("id", id).query(Organizacao.class).optional().orElseThrow(CatalogoController::ausente);
    }

    @PostMapping("/organizacoes")
    ResponseEntity<Organizacao> criarOrganizacao(@Valid @RequestBody Organizacao dados) {
        long id = inserir("INSERT INTO organizacoes (nome, cidade, email) VALUES (:nome, :cidade, :email)",
                campos(dados));
        return ResponseEntity.created(URI.create("/api/organizacoes/" + id)).body(organizacao(id));
    }

    @PutMapping("/organizacoes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void alterarOrganizacao(@PathVariable long id, @Valid @RequestBody Organizacao dados) {
        alterar(jdbc.sql("UPDATE organizacoes SET nome = :nome, cidade = :cidade, email = :email WHERE id = :id")
                .params(campos(dados)), id);
    }

    @DeleteMapping("/organizacoes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void excluirOrganizacao(@PathVariable long id) {
        alterar(jdbc.sql("DELETE FROM organizacoes WHERE id = :id"), id);
    }

    @GetMapping("/formacoes")
    List<Formacao> formacoes() {
        return jdbc.sql("""
                SELECT id, organizacao_id, titulo, area, descricao, carga_horaria
                FROM formacoes ORDER BY titulo, id
                """).query(Formacao.class).list();
    }

    @GetMapping("/formacoes/{id}")
    Formacao formacao(@PathVariable long id) {
        return jdbc.sql("""
                SELECT id, organizacao_id, titulo, area, descricao, carga_horaria
                FROM formacoes WHERE id = :id
                """).param("id", id).query(Formacao.class).optional().orElseThrow(CatalogoController::ausente);
    }

    @PostMapping("/formacoes")
    ResponseEntity<Formacao> criarFormacao(@Valid @RequestBody Formacao dados) {
        long id = inserir("""
                INSERT INTO formacoes (organizacao_id, titulo, area, descricao, carga_horaria)
                VALUES (:organizacaoId, :titulo, :area, :descricao, :cargaHoraria)
                """, campos(dados));
        return ResponseEntity.created(URI.create("/api/formacoes/" + id)).body(formacao(id));
    }

    @PutMapping("/formacoes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void alterarFormacao(@PathVariable long id, @Valid @RequestBody Formacao dados) {
        alterar(jdbc.sql("""
                UPDATE formacoes SET organizacao_id = :organizacaoId, titulo = :titulo, area = :area,
                    descricao = :descricao, carga_horaria = :cargaHoraria WHERE id = :id
                """).params(campos(dados)), id);
    }

    @DeleteMapping("/formacoes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void excluirFormacao(@PathVariable long id) {
        alterar(jdbc.sql("DELETE FROM formacoes WHERE id = :id"), id);
    }

    @GetMapping("/turmas")
    List<Turma> turmas() {
        return jdbc.sql("SELECT id, formacao_id, inicio, modalidade, vagas FROM turmas ORDER BY inicio, id")
                .query(Turma.class).list();
    }

    @GetMapping("/turmas/{id}")
    Turma turma(@PathVariable long id) {
        return jdbc.sql("SELECT id, formacao_id, inicio, modalidade, vagas FROM turmas WHERE id = :id")
                .param("id", id).query(Turma.class).optional().orElseThrow(CatalogoController::ausente);
    }

    @PostMapping("/turmas")
    ResponseEntity<Turma> criarTurma(@Valid @RequestBody Turma dados) {
        long id = inserir("""
                INSERT INTO turmas (formacao_id, inicio, modalidade, vagas)
                VALUES (:formacaoId, :inicio, :modalidade, :vagas)
                """, campos(dados));
        return ResponseEntity.created(URI.create("/api/turmas/" + id)).body(turma(id));
    }

    @PutMapping("/turmas/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void alterarTurma(@PathVariable long id, @Valid @RequestBody Turma dados) {
        alterar(jdbc.sql("""
                UPDATE turmas SET formacao_id = :formacaoId, inicio = :inicio,
                    modalidade = :modalidade, vagas = :vagas WHERE id = :id
                """).params(campos(dados)), id);
    }

    @DeleteMapping("/turmas/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void excluirTurma(@PathVariable long id) {
        alterar(jdbc.sql("DELETE FROM turmas WHERE id = :id"), id);
    }

    private long inserir(String sql, Map<String, ?> campos) {
        var chaves = new GeneratedKeyHolder();
        jdbc.sql(sql).params(campos).update(chaves, "id");
        return chaves.getKey().longValue();
    }

    private void alterar(JdbcClient.StatementSpec sql, long id) {
        if (sql.param("id", id).update() == 0) throw ausente();
    }

    private static ResponseStatusException ausente() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Registro não encontrado.");
    }

    private static Map<String, ?> campos(Organizacao o) {
        return Map.of("nome", o.nome().strip(), "cidade", o.cidade().strip(), "email", o.email().strip());
    }

    private static Map<String, ?> campos(Formacao f) {
        return Map.of("organizacaoId", f.organizacaoId(), "titulo", f.titulo().strip(),
                "area", f.area().strip(), "descricao", f.descricao().strip(), "cargaHoraria", f.cargaHoraria());
    }

    private static Map<String, ?> campos(Turma t) {
        return Map.of("formacaoId", t.formacaoId(), "inicio", t.inicio(),
                "modalidade", t.modalidade().name(), "vagas", t.vagas());
    }
}
