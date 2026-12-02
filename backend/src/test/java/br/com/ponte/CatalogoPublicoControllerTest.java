package br.com.ponte;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

import static org.junit.jupiter.api.Assertions.assertEquals;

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
}
