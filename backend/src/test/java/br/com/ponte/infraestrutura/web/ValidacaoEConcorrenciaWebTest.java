package br.com.ponte.infraestrutura.web;

import br.com.ponte.auth.AuthController;
import br.com.ponte.auth.AuthRepository;
import br.com.ponte.auth.AuthService;
import br.com.ponte.auth.LimitadorTaxaAuth;
import br.com.ponte.formacao.FormacaoController;
import br.com.ponte.formacao.FormacaoRepository;
import br.com.ponte.formacao.FormacaoService;
import br.com.ponte.inscricao.InscricaoController;
import br.com.ponte.inscricao.InscricaoRepository;
import br.com.ponte.inscricao.InscricaoRepository.InscricaoExistente;
import br.com.ponte.inscricao.InscricaoRepository.TurmaBloqueio;
import br.com.ponte.inscricao.InscricaoService;
import br.com.ponte.organizacao.ConsultaStatusOrganizacao;
import br.com.ponte.organizacao.OrganizacaoController;
import br.com.ponte.organizacao.OrganizacaoRepository;
import br.com.ponte.organizacao.OrganizacaoService;
import br.com.ponte.organizacao.StatusOrganizacao;
import br.com.ponte.seguranca.UsuarioAutenticado;
import br.com.ponte.turma.StatusTurma;
import br.com.ponte.turma.TurmaController;
import br.com.ponte.turma.TurmaRepository;
import br.com.ponte.turma.TurmaRepository.TurmaEdicao;
import br.com.ponte.turma.TurmaService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.jackson.autoconfigure.JacksonAutoConfiguration;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.json.JacksonJsonHttpMessageConverter;
import org.springframework.http.converter.json.ProblemDetailJacksonMixin;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

import static br.com.ponte.seguranca.RevalidacaoSessaoFilter.ATTR_ORG_STATUS;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ValidacaoEConcorrenciaWebTest {
    private static final Clock CLOCK_FIXO =
            Clock.fixed(Instant.parse("2026-11-30T12:00:00Z"), ZoneId.of("America/Sao_Paulo"));

    private OrganizacaoRepository orgRepo;
    private FormacaoRepository formacaoRepo;
    private TurmaRepository turmaRepo;
    private InscricaoRepository inscricaoRepo;
    private AuthRepository authRepo;
    private LimitadorTaxaAuth limitador;
    private MockMvc mvc;

    @BeforeEach
    void configurar() {
        orgRepo = mock(OrganizacaoRepository.class);
        formacaoRepo = mock(FormacaoRepository.class);
        turmaRepo = mock(TurmaRepository.class);
        inscricaoRepo = mock(InscricaoRepository.class);
        authRepo = mock(AuthRepository.class);
        limitador = new LimitadorTaxaAuth(CLOCK_FIXO, 1, 30, 10, 900, 1000);

        var consultaStatus = new ConsultaStatusOrganizacao(orgRepo);
        var orgService = new OrganizacaoService(orgRepo, consultaStatus);
        var formacaoService = new FormacaoService(formacaoRepo, orgService);
        var turmaService = new TurmaService(turmaRepo, formacaoService, orgService);
        var inscricaoService = new InscricaoService(inscricaoRepo, consultaStatus, CLOCK_FIXO);
        var authService = new AuthService(
                authRepo,
                new BCryptPasswordEncoder(),
                new HttpSessionSecurityContextRepository(),
                new HttpSessionCsrfTokenRepository(),
                limitador
        );

        JsonMapper.Builder mapperBuilder = JsonMapper.builder()
                .addMixIn(ProblemDetail.class, ProblemDetailJacksonMixin.class);
        new JacksonConfig().rejeitarFloatsComoInteiro().customize(mapperBuilder);

        mvc = MockMvcBuilders.standaloneSetup(
                        new SaudeController(),
                        new OrganizacaoController(orgService),
                        new FormacaoController(formacaoService),
                        new TurmaController(turmaService),
                        new InscricaoController(inscricaoService),
                        new AuthController(authService)
                )
                .setControllerAdvice(new ErrosApiAdvice())
                .setMessageConverters(new JacksonJsonHttpMessageConverter(mapperBuilder.build()))
                .build();
    }

    @Test
    void jacksonAutoConfigurationDesabilitaAcceptFloatAsIntViaPropriedadeECustomizer() {
        new ApplicationContextRunner()
                .withConfiguration(AutoConfigurations.of(JacksonAutoConfiguration.class))
                .withUserConfiguration(JacksonConfig.class)
                .withPropertyValues("spring.jackson.deserialization.accept-float-as-int=false")
                .run(ctx -> {
                    JsonMapper mapper = ctx.getBean(JsonMapper.class);
                    assertFalse(mapper.deserializationConfig().isEnabled(DeserializationFeature.ACCEPT_FLOAT_AS_INT));
                });
    }

    @Test
    void saudeRetornaUp() throws Exception {
        mvc.perform(get("/api/saude"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }

    @ParameterizedTest
    @ValueSource(booleans = {true, false})
    void organizacaoSuspensaPeloStatusRevalidadoOuBancoRespeitaAsRegrasDeAcesso(boolean statusNaRequisicao)
            throws Exception {
        var organizacao = auth(2L, UsuarioAutenticado.Papel.ORGANIZACAO, 10L);
        when(formacaoRepo.buscarOrganizacaoId(1L)).thenReturn(Optional.of(10L));
        if (!statusNaRequisicao) {
            when(orgRepo.buscarStatus(10L)).thenReturn(Optional.of(StatusOrganizacao.SUSPENSA));
        }

        var criarFormacao = post("/api/formacoes")
                .principal(organizacao)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"organizacaoId":10,"titulo":"Curso Teste","area":"Tecnologia",
                         "descricao":"Descrição válida.","cargaHoraria":12}
                        """);
        var criarTurma = post("/api/turmas")
                .principal(organizacao)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"formacaoId":1,"inicio":"2030-09-17","horario":"Quartas, 19h",
                         "modalidade":"ONLINE","vagas":24}
                        """);
        var listarInscritos = get("/api/turmas/1/inscricoes").principal(organizacao);

        if (statusNaRequisicao) {
            criarFormacao.requestAttr(ATTR_ORG_STATUS, "SUSPENSA");
            criarTurma.requestAttr(ATTR_ORG_STATUS, "SUSPENSA");
            listarInscritos.requestAttr(ATTR_ORG_STATUS, "SUSPENSA");
        }

        mvc.perform(criarFormacao)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.mensagem").value(
                        "Organizações suspensas ficam em modo somente leitura e não podem alterar cadastros."));
        mvc.perform(criarTurma)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.mensagem").value(
                        "Organizações suspensas ficam em modo somente leitura e não podem alterar cadastros."));
        mvc.perform(listarInscritos)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.mensagem").value(
                        "Organizações suspensas não podem consultar a lista de inscritos."));

        verify(orgRepo, times(statusNaRequisicao ? 0 : 3)).buscarStatus(10L);
    }

    @Test
    void rejeitaFracaoEmVagasECargaHorariaComProblemDetail400() throws Exception {
        var admin = auth(1L, UsuarioAutenticado.Papel.ADMIN, null);

        mvc.perform(post("/api/turmas")
                        .principal(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "formacaoId": 1,
                                  "inicio": "2030-09-17",
                                  "horario": "Quartas, 19h",
                                  "modalidade": "ONLINE",
                                  "vagas": 24.5
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.mensagem").isNotEmpty())
                .andExpect(jsonPath("$.campos.vagas").isNotEmpty());

        mvc.perform(post("/api/formacoes")
                        .principal(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "organizacaoId": 1,
                                  "titulo": "Curso Teste",
                                  "area": "Tecnologia",
                                  "descricao": "Descrição válida.",
                                  "cargaHoraria": 12.5
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.mensagem").isNotEmpty())
                .andExpect(jsonPath("$.campos.cargaHoraria").isNotEmpty());
    }

    @Test
    void erroValidacaoBeanValidationRetornaProblemDetailComMensagemECampos() throws Exception {
        var admin = auth(1L, UsuarioAutenticado.Papel.ADMIN, null);

        mvc.perform(post("/api/organizacoes")
                        .principal(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "nome": "   ",
                                  "cidade": "Porto Alegre",
                                  "email": "invalido"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.mensagem").isNotEmpty())
                .andExpect(jsonPath("$.campos.nome").isNotEmpty())
                .andExpect(jsonPath("$.campos.email").isNotEmpty());
    }

    @Test
    void toctouZeroLinhasAfetadasRetorna404Nunca204() throws Exception {
        var admin = auth(1L, UsuarioAutenticado.Papel.ADMIN, null);
        var aluno = auth(3L, UsuarioAutenticado.Papel.ALUNO, null);

        when(orgRepo.atualizar(anyLong(), any(), any())).thenReturn(0);
        when(orgRepo.atualizarStatus(anyLong(), any())).thenReturn(0);
        when(orgRepo.excluir(anyLong())).thenReturn(0);

        mvc.perform(put("/api/organizacoes/999")
                        .principal(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nome":"Org","cidade":"POA","email":"org@example.org","status":"APROVADA"}
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.mensagem").isNotEmpty())
                .andExpect(jsonPath("$.campos").isMap());

        mvc.perform(patch("/api/organizacoes/999/status")
                        .principal(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status":"APROVADA"}
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.mensagem").isNotEmpty())
                .andExpect(jsonPath("$.campos").isMap());

        mvc.perform(delete("/api/organizacoes/999").principal(admin))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.mensagem").isNotEmpty())
                .andExpect(jsonPath("$.campos").isMap());

        when(formacaoRepo.buscarOrganizacaoIdParaAtualizacao(999L)).thenReturn(Optional.of(1L));
        when(formacaoRepo.atualizar(anyLong(), any())).thenReturn(0);
        when(formacaoRepo.excluir(anyLong())).thenReturn(0);

        mvc.perform(put("/api/formacoes/999")
                        .principal(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"organizacaoId":1,"titulo":"Curso","area":"Tech","descricao":"Desc","cargaHoraria":10}
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.mensagem").isNotEmpty())
                .andExpect(jsonPath("$.campos").isMap());

        mvc.perform(delete("/api/formacoes/999").principal(admin))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.mensagem").isNotEmpty())
                .andExpect(jsonPath("$.campos").isMap());

        when(turmaRepo.buscarParaEdicaoComTrava(999L))
                .thenReturn(Optional.of(new TurmaEdicao(1L, StatusTurma.ABERTA)));
        when(turmaRepo.buscarFormacaoIdComTrava(999L)).thenReturn(Optional.of(1L));
        when(turmaRepo.contarInscricoesConfirmadas(999L)).thenReturn(0);
        when(turmaRepo.atualizar(anyLong(), any(), any())).thenReturn(0);
        when(turmaRepo.excluir(anyLong())).thenReturn(0);

        mvc.perform(put("/api/turmas/999")
                        .principal(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"formacaoId":1,"inicio":"2030-09-17","horario":"19h","modalidade":"ONLINE","vagas":10}
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.mensagem").isNotEmpty())
                .andExpect(jsonPath("$.campos").isMap());

        mvc.perform(delete("/api/turmas/999").principal(admin))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.mensagem").isNotEmpty())
                .andExpect(jsonPath("$.campos").isMap());

        when(inscricaoRepo.buscarPorId(999L))
                .thenReturn(Optional.of(new InscricaoExistente(999L, 5L, 3L, "CONFIRMADA")));
        when(inscricaoRepo.travarTurma(5L))
                .thenReturn(Optional.of(new TurmaBloqueio(5L, 10, LocalDate.of(2030, 9, 17), "ABERTA", "APROVADA")));
        when(inscricaoRepo.cancelarConfirmada(999L, 3L)).thenReturn(0);

        mvc.perform(delete("/api/inscricoes/999").principal(aluno))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.mensagem").isNotEmpty())
                .andExpect(jsonPath("$.campos").isMap());
    }

    @Test
    void emailDuplicadoConcorrenteEmOrganizacaoECadastroRetorna409ComCamposEmail() throws Exception {
        var admin = auth(1L, UsuarioAutenticado.Papel.ADMIN, null);

        when(orgRepo.inserir(any(), any())).thenThrow(new DuplicateKeyException("uk_organizacoes_email"));

        mvc.perform(post("/api/organizacoes")
                        .principal(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nome":"Org","cidade":"POA","email":"dup@example.org"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.mensagem").isNotEmpty())
                .andExpect(jsonPath("$.campos.email").isNotEmpty());

        when(authRepo.existeUsuarioPorEmail(anyString())).thenReturn(false);
        when(authRepo.existeOrganizacaoPorEmail(anyString())).thenReturn(false);
        when(authRepo.inserirOrganizacaoPendente(anyString(), anyString(), anyString(), any()))
                .thenThrow(new DuplicateKeyException("uk_organizacoes_email"));

        mvc.perform(post("/api/auth/cadastro")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "nome": "Resp",
                                  "email": "dup@example.org",
                                  "senha": "segredo123",
                                  "tipo": "ORGANIZACAO",
                                  "organizacaoNome": "Org Dup",
                                  "cidade": "Porto Alegre"
                                }
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.mensagem").isNotEmpty())
                .andExpect(jsonPath("$.campos.email").isNotEmpty());
    }

    @Test
    void limiteTaxaRetorna429ComRetryAfterEMensagemECampos() throws Exception {
        when(authRepo.buscarPorEmail(anyString())).thenReturn(Optional.empty());

        mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"alvo@example.org","senha":"errada"}
                                """))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.mensagem").isNotEmpty())
                .andExpect(jsonPath("$.campos").isMap());

        mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"alvo@example.org","senha":"errada"}
                                """))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.status").value(429))
                .andExpect(jsonPath("$.mensagem").isNotEmpty())
                .andExpect(jsonPath("$.campos").isMap());
    }

    private static UsernamePasswordAuthenticationToken auth(
            long id,
            UsuarioAutenticado.Papel papel,
            Long organizacaoId
    ) {
        var principal = new UsuarioAutenticado(id, "Teste", "teste@ponte.local", papel, organizacaoId);
        return UsernamePasswordAuthenticationToken.authenticated(
                principal,
                null,
                List.of(new SimpleGrantedAuthority("ROLE_" + papel.name()))
        );
    }
}
