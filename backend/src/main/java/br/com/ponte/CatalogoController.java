package br.com.ponte;

import jakarta.servlet.http.HttpServletRequest;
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
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class CatalogoController {
    private static final String ORGANIZACAO_SOMENTE_LEITURA =
            "Organizações suspensas ficam em modo somente leitura e não podem alterar cadastros.";

    private final JdbcClient jdbc;

    public CatalogoController(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public enum StatusOrganizacao { PENDENTE, APROVADA, SUSPENSA }

    public enum Modalidade { ONLINE, PRESENCIAL, HIBRIDA }

    public enum StatusTurma { ABERTA, LOTADA, CANCELADA }

    public record Organizacao(
            Long id,
            @NotBlank @Size(max = 120) String nome,
            @NotBlank @Size(max = 120) String cidade,
            @NotBlank @Email @Size(max = 180) String email,
            @Size(max = 30) String telefone,
            StatusOrganizacao status
    ) {}

    public record StatusOrganizacaoRequest(@NotNull StatusOrganizacao status) {}

    public record Formacao(
            Long id,
            @NotNull @Positive Long organizacaoId,
            @NotBlank @Size(max = 150) String titulo,
            @NotBlank @Size(max = 80) String area,
            @NotBlank @Size(max = 600) String descricao,
            @NotNull @Positive @Max(1000) Integer cargaHoraria
    ) {}

    public record Turma(
            Long id,
            @NotNull @Positive Long formacaoId,
            @NotNull LocalDate inicio,
            @NotBlank @Size(max = 100) String horario,
            @Size(max = 200) String localAula,
            @NotNull Modalidade modalidade,
            @NotNull @Positive @Max(500) Integer vagas,
            StatusTurma status,
            Integer vagasDisponiveis
    ) {}

    private record TurmaEdicao(long formacaoId, StatusTurma status) {}

    @GetMapping("/organizacoes")
    List<Organizacao> organizacoes(Authentication auth) {
        UsuarioAutenticado usuario = usuario(auth);
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO) {
            return jdbc.sql("""
                    SELECT id, nome, cidade, email, telefone, status
                    FROM organizacoes
                    WHERE id = :orgId
                    ORDER BY nome, id
                    """)
                    .param("orgId", usuario.organizacaoId())
                    .query(Organizacao.class)
                    .list();
        }
        return jdbc.sql("""
                SELECT id, nome, cidade, email, telefone, status
                FROM organizacoes
                ORDER BY nome, id
                """).query(Organizacao.class).list();
    }

    @GetMapping("/organizacoes/{id}")
    Organizacao organizacao(@PathVariable long id, Authentication auth) {
        UsuarioAutenticado usuario = usuario(auth);
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO && !Long.valueOf(id).equals(usuario.organizacaoId())) {
            throw proibido("Você só pode consultar os dados da sua organização.");
        }
        return jdbc.sql("SELECT id, nome, cidade, email, telefone, status FROM organizacoes WHERE id = :id")
                .param("id", id)
                .query(Organizacao.class)
                .optional()
                .orElseThrow(CatalogoController::ausente);
    }

    @PostMapping("/organizacoes")
    ResponseEntity<Organizacao> criarOrganizacao(@Valid @RequestBody Organizacao dados, Authentication auth) {
        exigirAdmin(usuario(auth), "Apenas administradores podem cadastrar novas organizações.");
        StatusOrganizacao status = dados.status() != null ? dados.status() : StatusOrganizacao.APROVADA;
        long id = inserir("""
                INSERT INTO organizacoes (nome, cidade, email, telefone, status)
                VALUES (:nome, :cidade, :email, :telefone, :status)
                """, camposOrganizacao(dados, status));
        return ResponseEntity.created(URI.create("/api/organizacoes/" + id)).body(buscarOrganizacao(id));
    }

    @PutMapping("/organizacoes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    void alterarOrganizacao(
            @PathVariable long id,
            @Valid @RequestBody Organizacao dados,
            Authentication auth
    ) {
        UsuarioAutenticado usuario = usuario(auth);
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO) {
            if (!Long.valueOf(id).equals(usuario.organizacaoId())) {
                throw proibido("Você só pode editar os dados da sua organização.");
            }
            StatusOrganizacao status = jdbc.sql("SELECT status FROM organizacoes WHERE id = :id FOR UPDATE")
                    .param("id", id)
                    .query(StatusOrganizacao.class)
                    .optional()
                    .orElseThrow(CatalogoController::ausente);
            if (status == StatusOrganizacao.SUSPENSA) {
                throw proibido(ORGANIZACAO_SOMENTE_LEITURA);
            }
        }
        StatusOrganizacao statusFinal = usuario.papel() == UsuarioAutenticado.Papel.ADMIN ? dados.status() : null;
        alterar(jdbc.sql("""
                UPDATE organizacoes
                SET nome = :nome, cidade = :cidade, email = :email, telefone = :telefone,
                    status = COALESCE(:status, status)
                WHERE id = :id
                """).params(camposOrganizacao(dados, statusFinal)), id);
    }

    @PatchMapping("/organizacoes/{id}/status")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void alterarStatusOrganizacao(@PathVariable long id, @Valid @RequestBody StatusOrganizacaoRequest dados, Authentication auth) {
        exigirAdmin(usuario(auth), "Apenas administradores podem moderar organizações.");
        alterar(jdbc.sql("UPDATE organizacoes SET status = :status WHERE id = :id")
                .param("status", dados.status().name()), id);
    }

    @DeleteMapping("/organizacoes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void excluirOrganizacao(@PathVariable long id, Authentication auth) {
        exigirAdmin(usuario(auth), "Apenas administradores podem excluir organizações.");
        alterar(jdbc.sql("DELETE FROM organizacoes WHERE id = :id"), id);
    }

    @GetMapping("/formacoes")
    List<Formacao> formacoes(Authentication auth) {
        UsuarioAutenticado usuario = usuario(auth);
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO) {
            return jdbc.sql("""
                    SELECT id, organizacao_id, titulo, area, descricao, carga_horaria
                    FROM formacoes
                    WHERE organizacao_id = :orgId
                    ORDER BY titulo, id
                    """)
                    .param("orgId", usuario.organizacaoId())
                    .query(Formacao.class)
                    .list();
        }
        return jdbc.sql("""
                SELECT id, organizacao_id, titulo, area, descricao, carga_horaria
                FROM formacoes
                ORDER BY titulo, id
                """).query(Formacao.class).list();
    }

    @GetMapping("/formacoes/{id}")
    Formacao formacao(@PathVariable long id, Authentication auth) {
        Formacao encontrada = buscarFormacao(id);
        UsuarioAutenticado usuario = usuario(auth);
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO
                && !encontrada.organizacaoId().equals(usuario.organizacaoId())) {
            throw proibido("Você só pode consultar formações da sua organização.");
        }
        return encontrada;
    }

    @PostMapping("/formacoes")
    ResponseEntity<Formacao> criarFormacao(
            @Valid @RequestBody Formacao dados,
            Authentication auth,
            HttpServletRequest request
    ) {
        UsuarioAutenticado usuario = usuario(auth);
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO
                && !dados.organizacaoId().equals(usuario.organizacaoId())) {
            throw proibido("Você só pode criar formações para a sua organização.");
        }
        exigirOrganizacaoAtivaParaEscrita(usuario, request);
        long id = inserir("""
                INSERT INTO formacoes (organizacao_id, titulo, area, descricao, carga_horaria)
                VALUES (:organizacaoId, :titulo, :area, :descricao, :cargaHoraria)
                """, camposFormacao(dados));
        return ResponseEntity.created(URI.create("/api/formacoes/" + id)).body(buscarFormacao(id));
    }

    @PutMapping("/formacoes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void alterarFormacao(
            @PathVariable long id,
            @Valid @RequestBody Formacao dados,
            Authentication auth,
            HttpServletRequest request
    ) {
        UsuarioAutenticado usuario = usuario(auth);
        Formacao atual = buscarFormacao(id);
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO) {
            if (!atual.organizacaoId().equals(usuario.organizacaoId())
                    || !dados.organizacaoId().equals(usuario.organizacaoId())) {
                throw proibido("Você só pode alterar formações da sua organização.");
            }
        }
        exigirOrganizacaoAtivaParaEscrita(usuario, request);
        alterar(jdbc.sql("""
                UPDATE formacoes
                SET organizacao_id = :organizacaoId, titulo = :titulo, area = :area,
                    descricao = :descricao, carga_horaria = :cargaHoraria
                WHERE id = :id
                """).params(camposFormacao(dados)), id);
    }

    @DeleteMapping("/formacoes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void excluirFormacao(@PathVariable long id, Authentication auth, HttpServletRequest request) {
        UsuarioAutenticado usuario = usuario(auth);
        Formacao atual = buscarFormacao(id);
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO
                && !atual.organizacaoId().equals(usuario.organizacaoId())) {
            throw proibido("Você só pode excluir formações da sua organização.");
        }
        exigirOrganizacaoAtivaParaEscrita(usuario, request);
        alterar(jdbc.sql("DELETE FROM formacoes WHERE id = :id"), id);
    }

    @GetMapping("/turmas")
    List<Turma> turmas(Authentication auth) {
        UsuarioAutenticado usuario = usuario(auth);
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO) {
            return jdbc.sql("""
                    SELECT t.id, t.formacao_id, t.inicio, t.horario, t.local_aula, t.modalidade, t.vagas, t.status,
                           GREATEST(0, CAST(t.vagas AS SIGNED) - COALESCE(ic.confirmadas, 0)) AS vagas_disponiveis
                    FROM turmas t
                    JOIN formacoes f ON f.id = t.formacao_id
                    LEFT JOIN (
                        SELECT turma_id, COUNT(*) AS confirmadas
                        FROM inscricoes
                        WHERE status = 'CONFIRMADA'
                        GROUP BY turma_id
                    ) ic ON ic.turma_id = t.id
                    WHERE f.organizacao_id = :orgId
                    ORDER BY t.inicio, t.id
                    """)
                    .param("orgId", usuario.organizacaoId())
                    .query(Turma.class)
                    .list();
        }
        return jdbc.sql("""
                SELECT t.id, t.formacao_id, t.inicio, t.horario, t.local_aula, t.modalidade, t.vagas, t.status,
                       GREATEST(0, CAST(t.vagas AS SIGNED) - COALESCE(ic.confirmadas, 0)) AS vagas_disponiveis
                FROM turmas t
                LEFT JOIN (
                    SELECT turma_id, COUNT(*) AS confirmadas
                    FROM inscricoes
                    WHERE status = 'CONFIRMADA'
                    GROUP BY turma_id
                ) ic ON ic.turma_id = t.id
                ORDER BY t.inicio, t.id
                """).query(Turma.class).list();
    }

    @GetMapping("/turmas/{id}")
    Turma turma(@PathVariable long id, Authentication auth) {
        Turma encontrada = buscarTurma(id);
        UsuarioAutenticado usuario = usuario(auth);
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO) {
            verificarDonoFormacao(encontrada.formacaoId(), usuario.organizacaoId());
        }
        return encontrada;
    }

    @PostMapping("/turmas")
    ResponseEntity<Turma> criarTurma(@Valid @RequestBody Turma dados, Authentication auth, HttpServletRequest request) {
        UsuarioAutenticado usuario = usuario(auth);
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO) {
            verificarDonoFormacao(dados.formacaoId(), usuario.organizacaoId());
        }
        exigirOrganizacaoAtivaParaEscrita(usuario, request);
        validarTurma(dados);
        StatusTurma status = dados.status() != null ? dados.status() : StatusTurma.ABERTA;
        long id = inserir("""
                INSERT INTO turmas (formacao_id, inicio, horario, local_aula, modalidade, vagas, status)
                VALUES (:formacaoId, :inicio, :horario, :localAula, :modalidade, :vagas, :status)
                """, camposTurma(dados, status));
        return ResponseEntity.created(URI.create("/api/turmas/" + id)).body(buscarTurma(id));
    }

    @PutMapping("/turmas/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    void alterarTurma(
            @PathVariable long id,
            @Valid @RequestBody Turma dados,
            Authentication auth,
            HttpServletRequest request
    ) {
        UsuarioAutenticado usuario = usuario(auth);
        exigirOrganizacaoAtivaParaEscrita(usuario, request);
        // A edição precisa usar a mesma trava da reserva de vagas.
        TurmaEdicao atual = jdbc.sql("SELECT formacao_id, status FROM turmas WHERE id = :id FOR UPDATE")
                .param("id", id)
                .query(TurmaEdicao.class)
                .optional()
                .orElseThrow(CatalogoController::ausente);
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO) {
            verificarDonoFormacao(atual.formacaoId(), usuario.organizacaoId());
            verificarDonoFormacao(dados.formacaoId(), usuario.organizacaoId());
        }
        validarTurma(dados);

        int confirmadas = contarInscricoesConfirmadas(id);
        if (dados.vagas() < confirmadas) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Informe pelo menos " + confirmadas + " vagas para manter as inscrições confirmadas.");
        }
        StatusTurma statusFinal = dados.status() != null ? dados.status() : atual.status();
        if (statusFinal != StatusTurma.CANCELADA) {
            statusFinal = confirmadas >= dados.vagas() ? StatusTurma.LOTADA : StatusTurma.ABERTA;
        }

        alterar(jdbc.sql("""
                UPDATE turmas
                SET formacao_id = :formacaoId, inicio = :inicio, horario = :horario,
                    local_aula = :localAula, modalidade = :modalidade, vagas = :vagas, status = :status
                WHERE id = :id
                """).params(camposTurma(dados, statusFinal)), id);
    }

    @DeleteMapping("/turmas/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    void excluirTurma(@PathVariable long id, Authentication auth, HttpServletRequest request) {
        UsuarioAutenticado usuario = usuario(auth);
        exigirOrganizacaoAtivaParaEscrita(usuario, request);
        Long formacaoId = jdbc.sql("SELECT formacao_id FROM turmas WHERE id = :id FOR UPDATE")
                .param("id", id)
                .query(Long.class)
                .optional()
                .orElseThrow(CatalogoController::ausente);
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO) {
            verificarDonoFormacao(formacaoId, usuario.organizacaoId());
        }
        if (contarInscricoesConfirmadas(id) > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Não é possível excluir uma turma com alunos inscritos.");
        }
        jdbc.sql("DELETE FROM inscricoes WHERE turma_id = :id AND status = 'CANCELADA'")
                .param("id", id)
                .update();
        alterar(jdbc.sql("DELETE FROM turmas WHERE id = :id"), id);
    }

    private Organizacao buscarOrganizacao(long id) {
        return jdbc.sql("SELECT id, nome, cidade, email, telefone, status FROM organizacoes WHERE id = :id")
                .param("id", id)
                .query(Organizacao.class)
                .optional()
                .orElseThrow(CatalogoController::ausente);
    }

    private Formacao buscarFormacao(long id) {
        return jdbc.sql("""
                SELECT id, organizacao_id, titulo, area, descricao, carga_horaria
                FROM formacoes WHERE id = :id
                """)
                .param("id", id)
                .query(Formacao.class)
                .optional()
                .orElseThrow(CatalogoController::ausente);
    }

    private Turma buscarTurma(long id) {
        return jdbc.sql("""
                SELECT t.id, t.formacao_id, t.inicio, t.horario, t.local_aula, t.modalidade, t.vagas, t.status,
                       GREATEST(0, CAST(t.vagas AS SIGNED) - COALESCE(ic.confirmadas, 0)) AS vagas_disponiveis
                FROM turmas t
                LEFT JOIN (
                    SELECT turma_id, COUNT(*) AS confirmadas
                    FROM inscricoes
                    WHERE status = 'CONFIRMADA'
                    GROUP BY turma_id
                ) ic ON ic.turma_id = t.id
                WHERE t.id = :id
                """)
                .param("id", id)
                .query(Turma.class)
                .optional()
                .orElseThrow(CatalogoController::ausente);
    }

    private int contarInscricoesConfirmadas(long turmaId) {
        Integer total = jdbc.sql("SELECT COUNT(*) FROM inscricoes WHERE turma_id = :id AND status = 'CONFIRMADA'")
                .param("id", turmaId)
                .query(Integer.class)
                .single();
        return total != null ? total : 0;
    }

    private void exigirOrganizacaoAtivaParaEscrita(UsuarioAutenticado usuario, HttpServletRequest request) {
        if (usuario.papel() != UsuarioAutenticado.Papel.ORGANIZACAO) {
            return;
        }
        String status = RevalidacaoSessaoFilter.statusOrganizacao(request);
        if (status == null && usuario.organizacaoId() != null) {
            status = jdbc.sql("SELECT status FROM organizacoes WHERE id = :id")
                    .param("id", usuario.organizacaoId())
                    .query(String.class)
                    .optional()
                    .orElse(null);
        }
        if ("SUSPENSA".equals(status)) {
            throw proibido(ORGANIZACAO_SOMENTE_LEITURA);
        }
    }

    private void verificarDonoFormacao(long formacaoId, Long organizacaoId) {
        Long dono = jdbc.sql("SELECT organizacao_id FROM formacoes WHERE id = :id")
                .param("id", formacaoId)
                .query(Long.class)
                .optional()
                .orElse(null);
        if (dono == null || !dono.equals(organizacaoId)) {
            throw proibido("Você só pode gerenciar turmas vinculadas à sua organização.");
        }
    }

    private static void validarTurma(Turma dados) {
        if ((dados.modalidade() == Modalidade.PRESENCIAL || dados.modalidade() == Modalidade.HIBRIDA)
                && (dados.localAula() == null || dados.localAula().isBlank())) {
            throw new ErrosApi.ErroCampoException(
                    HttpStatus.BAD_REQUEST,
                    "Informe o local da aula para turmas presenciais ou híbridas.",
                    Map.of("localAula", "Informe o local da aula.")
            );
        }
    }

    private long inserir(String sql, Map<String, ?> campos) {
        var chaves = new GeneratedKeyHolder();
        jdbc.sql(sql).params(campos).update(chaves, "id");
        return chaves.getKey().longValue();
    }

    private void alterar(JdbcClient.StatementSpec sql, long id) {
        if (sql.param("id", id).update() == 0) throw ausente();
    }

    private static UsuarioAutenticado usuario(Authentication auth) {
        if (auth == null || !(auth.getPrincipal() instanceof UsuarioAutenticado u)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Faça login para continuar.");
        }
        return u;
    }

    private static void exigirAdmin(UsuarioAutenticado usuario, String mensagem) {
        if (usuario.papel() != UsuarioAutenticado.Papel.ADMIN) {
            throw proibido(mensagem);
        }
    }

    private static ResponseStatusException ausente() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Registro não encontrado.");
    }

    private static ResponseStatusException proibido(String mensagem) {
        return new ResponseStatusException(HttpStatus.FORBIDDEN, mensagem);
    }

    private static Map<String, Object> camposOrganizacao(Organizacao o, StatusOrganizacao status) {
        Map<String, Object> mapa = new LinkedHashMap<>();
        mapa.put("nome", o.nome().strip());
        mapa.put("cidade", o.cidade().strip());
        mapa.put("email", o.email().strip());
        mapa.put("telefone", o.telefone() != null && !o.telefone().isBlank() ? o.telefone().strip() : null);
        mapa.put("status", status != null ? status.name() : null);
        return mapa;
    }

    private static Map<String, Object> camposFormacao(Formacao f) {
        return Map.of(
                "organizacaoId", f.organizacaoId(),
                "titulo", f.titulo().strip(),
                "area", f.area().strip(),
                "descricao", f.descricao().strip(),
                "cargaHoraria", f.cargaHoraria()
        );
    }

    private static Map<String, Object> camposTurma(Turma t, StatusTurma status) {
        Map<String, Object> mapa = new LinkedHashMap<>();
        mapa.put("formacaoId", t.formacaoId());
        mapa.put("inicio", t.inicio());
        mapa.put("horario", t.horario().strip());
        mapa.put("localAula", t.localAula() != null && !t.localAula().isBlank() ? t.localAula().strip() : null);
        mapa.put("modalidade", t.modalidade().name());
        mapa.put("vagas", t.vagas());
        mapa.put("status", status.name());
        return mapa;
    }
}
