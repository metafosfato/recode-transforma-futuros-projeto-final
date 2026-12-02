package br.com.ponte.catalogo;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class CatalogoPublicoControllerTest {
    @Test
    void escapaWildcardsLikeSemAlterarTextoNormal() {
        assertEquals("100!% de !_", CatalogoPublicoController.escaparLike("100% de _"));
        assertEquals("atencao!!", CatalogoPublicoController.escaparLike("atencao!"));
        assertEquals("informatica basica", CatalogoPublicoController.escaparLike("informatica basica"));
    }

    @Test
    void usaFusoAmericaSaoPauloParaDataAtual() {
        Clock clock = Clock.fixed(Instant.parse("2026-11-30T01:30:00Z"), ZoneId.of("America/Sao_Paulo"));
        assertEquals(LocalDate.of(2026, 11, 29), LocalDate.now(clock));
    }

    @Test
    void paginacaoComIntegerMaxValueNaoSofreOverflowERetornaListaVazia() {
        var repository = mock(CatalogoPublicoRepository.class);
        Clock clock = Clock.fixed(Instant.parse("2026-11-30T12:00:00Z"), ZoneId.of("America/Sao_Paulo"));
        when(repository.contar(anyString(), anyMap())).thenReturn(4L);
        when(repository.listarAreas(any(LocalDate.class))).thenReturn(List.of("Tecnologia"));

        var controller = new CatalogoPublicoController(new CatalogoPublicoService(repository, clock));
        CatalogoResponse resposta = controller.listar(null, null, null, Integer.MAX_VALUE, 24, null);

        assertTrue(resposta.itens().isEmpty());
        assertEquals(4L, resposta.total());
        assertEquals(Integer.MAX_VALUE, resposta.page());
        assertEquals(24, resposta.size());
        assertEquals(List.of("Tecnologia"), resposta.areas());
        verify(repository, never()).listarItens(anyString(), anyMap(), any(), anyInt(), anyLong());
    }
}
