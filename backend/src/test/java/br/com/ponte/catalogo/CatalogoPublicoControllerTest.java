package br.com.ponte.catalogo;

import br.com.ponte.catalogo.dto.CatalogoResponse;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.startsWith;
import static org.mockito.Mockito.RETURNS_DEEP_STUBS;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class CatalogoPublicoControllerTest {
    @Test
    void escapaWildcardsLikeSemAlterarTextoNormal() {
        assertEquals("100!% de !_", CatalogoPublicoRepository.escaparLike("100% de _"));
        assertEquals("atencao!!", CatalogoPublicoRepository.escaparLike("atencao!"));
        assertEquals("informatica basica", CatalogoPublicoRepository.escaparLike("informatica basica"));
    }

    @Test
    void usaFusoAmericaSaoPauloParaDataAtual() {
        Clock clock = Clock.fixed(Instant.parse("2026-11-30T01:30:00Z"), ZoneId.of("America/Sao_Paulo"));
        assertEquals(LocalDate.of(2026, 11, 29), LocalDate.now(clock));
    }

    @Test
    void paginacaoComIntegerMaxValueNaoSofreOverflowERetornaListaVazia() {
        var jdbc = mock(JdbcClient.class);
        var contagem = mock(JdbcClient.StatementSpec.class, RETURNS_DEEP_STUBS);
        var areas = mock(JdbcClient.StatementSpec.class, RETURNS_DEEP_STUBS);
        Clock clock = Clock.fixed(Instant.parse("2026-11-30T01:30:00Z"), ZoneId.of("America/Sao_Paulo"));
        LocalDate hoje = LocalDate.of(2026, 11, 29);
        when(jdbc.sql(startsWith("SELECT COUNT(*)"))).thenReturn(contagem);
        when(contagem.params(Map.of("hoje", hoje)).query(Long.class).single()).thenReturn(4L);
        when(jdbc.sql(startsWith("SELECT DISTINCT f.area"))).thenReturn(areas);
        when(areas.param("hoje", hoje).query(String.class).list()).thenReturn(List.of("Tecnologia"));

        var repository = new CatalogoPublicoRepository(jdbc);
        var controller = new CatalogoPublicoController(new CatalogoPublicoService(repository, clock));
        CatalogoResponse resposta = controller.listar(null, null, null, Integer.MAX_VALUE, 24, null);

        assertTrue(resposta.itens().isEmpty());
        assertEquals(4L, resposta.total());
        assertEquals(Integer.MAX_VALUE, resposta.page());
        assertEquals(24, resposta.size());
        assertEquals(List.of("Tecnologia"), resposta.areas());
        verify(jdbc, never()).sql(startsWith("SELECT t.id,"));
    }
}
