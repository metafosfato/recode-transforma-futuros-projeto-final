package br.com.ponte;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api")
public class InscricaoController {
    private final JdbcClient jdbc;
    private final Clock clock;

    public InscricaoController(JdbcClient jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    public record InscricaoCriada(long id, long turmaId, String status, int vagasDisponiveis) {}

    public record MinhaInscricao(
            long id,
            long turmaId,
            String status,
            Timestamp criadoEm,
            String titulo,
            String area,
            int cargaHoraria,
            LocalDate inicio,
            String horario,
            String localAula,
            String modalidade,
            String turmaStatus,
            String organizacaoNome,
            String organizacaoCidade,
            String organizacaoEmail,
            String organizacaoTelefone
    ) {}

    public record InscritoTurma(
            long id,
            long usuarioId,
            String nome,
            String email,
            String status,
            Timestamp criadoEm
    ) {}

    private record TurmaBloqueio(long id, int vagas, LocalDate inicio, String status, String orgStatus) {}

    private record InscricaoExistente(long id, long turmaId, long usuarioId, String status) {}

    @PostMapping("/turmas/{turmaId}/inscricoes")
    @Transactional
    ResponseEntity<InscricaoCriada> inscrever(@PathVariable long turmaId, Authentication auth) {
        UsuarioAutenticado aluno = exigirAluno(auth);

        TurmaBloqueio turma = jdbc.sql("""
                SELECT t.id, t.vagas, t.inicio, t.status, o.status AS org_status
                FROM turmas t
                JOIN formacoes f ON f.id = t.formacao_id
                JOIN organizacoes o ON o.id = f.organizacao_id
                WHERE t.id = :turmaId
                FOR UPDATE OF t
                """)
                .param("turmaId", turmaId)
                .query(TurmaBloqueio.class)
                .optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Turma não encontrada."));

        if (!"APROVADA".equals(turma.orgStatus())
                || "CANCELADA".equals(turma.status())
                || turma.inicio().isBefore(LocalDate.now(clock))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esta turma não está aberta para inscrições.");
        }

        InscricaoExistente existente = jdbc.sql("""
                SELECT id, turma_id, usuario_id, status
                FROM inscricoes
                WHERE turma_id = :turmaId AND usuario_id = :usuarioId
                """)
                .param("turmaId", turmaId)
                .param("usuarioId", aluno.id())
                .query(InscricaoExistente.class)
                .optional()
                .orElse(null);

        if (existente != null && "CONFIRMADA".equals(existente.status())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Você já está inscrito nesta turma.");
        }

        int confirmadas = contarConfirmadas(turmaId);
        if (confirmadas >= turma.vagas()) {
            jdbc.sql("UPDATE turmas SET status = 'LOTADA' WHERE id = :turmaId AND status = 'ABERTA'")
                    .param("turmaId", turmaId)
                    .update();
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esta turma já atingiu o limite de vagas.");
        }

        long inscricaoId;
        if (existente != null) {
            jdbc.sql("""
                    UPDATE inscricoes
                    SET status = 'CONFIRMADA', criado_em = CURRENT_TIMESTAMP
                    WHERE id = :id
                    """)
                    .param("id", existente.id())
                    .update();
            inscricaoId = existente.id();
        } else {
            var keys = new GeneratedKeyHolder();
            jdbc.sql("""
                    INSERT INTO inscricoes (turma_id, usuario_id, status)
                    VALUES (:turmaId, :usuarioId, 'CONFIRMADA')
                    """)
                    .param("turmaId", turmaId)
                    .param("usuarioId", aluno.id())
                    .update(keys, "id");
            inscricaoId = keys.getKey().longValue();
        }

        int restantes = Math.max(0, turma.vagas() - (confirmadas + 1));
        if (restantes == 0) {
            jdbc.sql("UPDATE turmas SET status = 'LOTADA' WHERE id = :turmaId")
                    .param("turmaId", turmaId)
                    .update();
        }

        return ResponseEntity.created(URI.create("/api/inscricoes/" + inscricaoId))
                .body(new InscricaoCriada(inscricaoId, turmaId, "CONFIRMADA", restantes));
    }

    @DeleteMapping("/inscricoes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    void cancelar(@PathVariable long id, Authentication auth) {
        UsuarioAutenticado aluno = exigirAluno(auth);

        InscricaoExistente inscricao = jdbc.sql("""
                SELECT id, turma_id, usuario_id, status
                FROM inscricoes
                WHERE id = :id
                """)
                .param("id", id)
                .query(InscricaoExistente.class)
                .optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Inscrição não encontrada."));

        if (inscricao.usuarioId() != aluno.id()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Você não pode cancelar a inscrição de outro usuário.");
        }
        if (!"CONFIRMADA".equals(inscricao.status())) {
            return;
        }

        TurmaBloqueio turma = jdbc.sql("""
                SELECT t.id, t.vagas, t.inicio, t.status, o.status AS org_status
                FROM turmas t
                JOIN formacoes f ON f.id = t.formacao_id
                JOIN organizacoes o ON o.id = f.organizacao_id
                WHERE t.id = :turmaId
                FOR UPDATE OF t
                """)
                .param("turmaId", inscricao.turmaId())
                .query(TurmaBloqueio.class)
                .single();

        int atualizadas = jdbc.sql("UPDATE inscricoes SET status = 'CANCELADA' WHERE id = :id AND status = 'CONFIRMADA'")
                .param("id", id)
                .update();
        if (atualizadas == 0) {
            return;
        }

        int confirmadas = contarConfirmadas(inscricao.turmaId());
        if ("LOTADA".equals(turma.status()) && confirmadas < turma.vagas()) {
            jdbc.sql("UPDATE turmas SET status = 'ABERTA' WHERE id = :turmaId")
                    .param("turmaId", inscricao.turmaId())
                    .update();
        }
    }

    @GetMapping("/minhas-inscricoes")
    List<MinhaInscricao> minhasInscricoes(Authentication auth) {
        UsuarioAutenticado aluno = exigirAluno(auth);
        return jdbc.sql("""
                SELECT i.id,
                       i.turma_id,
                       i.status,
                       i.criado_em,
                       f.titulo,
                       f.area,
                       f.carga_horaria,
                       t.inicio,
                       t.horario,
                       t.local_aula,
                       t.modalidade,
                       t.status AS turma_status,
                       o.nome AS organizacao_nome,
                       o.cidade AS organizacao_cidade,
                       o.email AS organizacao_email,
                       o.telefone AS organizacao_telefone
                FROM inscricoes i
                JOIN turmas t ON t.id = i.turma_id
                JOIN formacoes f ON f.id = t.formacao_id
                JOIN organizacoes o ON o.id = f.organizacao_id
                WHERE i.usuario_id = :usuarioId
                ORDER BY i.criado_em DESC, i.id DESC
                """)
                .param("usuarioId", aluno.id())
                .query(MinhaInscricao.class)
                .list();
    }

    @GetMapping("/turmas/{turmaId}/inscricoes")
    List<InscritoTurma> inscritosDaTurma(
            @PathVariable long turmaId,
            Authentication auth,
            HttpServletRequest request
    ) {
        UsuarioAutenticado usuario = usuario(auth);
        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO) {
            String orgStatus = RevalidacaoSessaoFilter.statusOrganizacao(request);
            if (orgStatus == null && usuario.organizacaoId() != null) {
                orgStatus = jdbc.sql("SELECT status FROM organizacoes WHERE id = :id")
                        .param("id", usuario.organizacaoId())
                        .query(String.class)
                        .optional()
                        .orElse(null);
            }
            if ("SUSPENSA".equals(orgStatus)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Organizações suspensas não podem consultar a lista de inscritos.");
            }
        }
        Long dono = jdbc.sql("""
                SELECT f.organizacao_id
                FROM turmas t
                JOIN formacoes f ON f.id = t.formacao_id
                WHERE t.id = :turmaId
                """)
                .param("turmaId", turmaId)
                .query(Long.class)
                .optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Turma não encontrada."));

        if (usuario.papel() == UsuarioAutenticado.Papel.ORGANIZACAO && !dono.equals(usuario.organizacaoId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Você só pode ver inscritos de turmas da sua organização.");
        }

        return jdbc.sql("""
                SELECT i.id,
                       u.id AS usuario_id,
                       u.nome,
                       u.email,
                       i.status,
                       i.criado_em
                FROM inscricoes i
                JOIN usuarios u ON u.id = i.usuario_id
                WHERE i.turma_id = :turmaId
                ORDER BY i.criado_em ASC, i.id ASC
                """)
                .param("turmaId", turmaId)
                .query(InscritoTurma.class)
                .list();
    }

    private int contarConfirmadas(long turmaId) {
        Integer total = jdbc.sql("SELECT COUNT(*) FROM inscricoes WHERE turma_id = :id AND status = 'CONFIRMADA'")
                .param("id", turmaId)
                .query(Integer.class)
                .single();
        return total != null ? total : 0;
    }

    private static UsuarioAutenticado usuario(Authentication auth) {
        if (auth == null || !(auth.getPrincipal() instanceof UsuarioAutenticado u)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Faça login para continuar.");
        }
        return u;
    }

    private static UsuarioAutenticado exigirAluno(Authentication auth) {
        UsuarioAutenticado u = usuario(auth);
        if (u.papel() != UsuarioAutenticado.Papel.ALUNO) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Apenas contas de aluno podem realizar inscrições.");
        }
        return u;
    }
}
