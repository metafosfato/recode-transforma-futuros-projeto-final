package br.com.ponte;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class LimitadorTaxaAuthTest {
    private static final class RelogioMutavel extends Clock {
        private Instant agora;
        private final ZoneId zona = ZoneId.of("America/Sao_Paulo");

        RelogioMutavel(Instant inicial) {
            this.agora = inicial;
        }

        void avancarSegundos(long segundos) {
            this.agora = this.agora.plusSeconds(segundos);
        }

        @Override
        public ZoneId getZone() {
            return zona;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return agora;
        }
    }

    @Test
    void bloqueiaAposCincoFalhasPorEmailELimpaNoSucesso() {
        var relogio = new RelogioMutavel(Instant.parse("2026-11-30T12:00:00Z"));
        var limitador = new LimitadorTaxaAuth(relogio, 5, 30, 10, 900, 1000);

        for (int i = 0; i < 5; i++) {
            assertTrue(limitador.verificarLogin("10.0.0.1", "aluna@example.org").isEmpty());
            limitador.registrarFalhaLogin("10.0.0.1", "aluna@example.org");
        }

        var espera = limitador.verificarLogin("10.0.0.2", "ALUNA@example.org");
        assertTrue(espera.isPresent());
        assertEquals(900L, espera.getAsLong());

        limitador.limparFalhasLogin("aluna@example.org");
        assertTrue(limitador.verificarLogin("10.0.0.2", "aluna@example.org").isEmpty());
    }

    @Test
    void bloqueiaPorIpMesmoVariandoEmailsELiberaAposJanela() {
        var relogio = new RelogioMutavel(Instant.parse("2026-11-30T12:00:00Z"));
        var limitador = new LimitadorTaxaAuth(relogio, 5, 3, 2, 60, 1000);

        for (int i = 0; i < 3; i++) {
            assertTrue(limitador.verificarLogin("192.168.1.10", "user" + i + "@example.org").isEmpty());
            limitador.registrarFalhaLogin("192.168.1.10", "user" + i + "@example.org");
        }

        var bloqueado = limitador.verificarLogin("192.168.1.10", "outro@example.org");
        assertTrue(bloqueado.isPresent());
        assertEquals(60L, bloqueado.getAsLong());

        relogio.avancarSegundos(61);
        assertTrue(limitador.verificarLogin("192.168.1.10", "outro@example.org").isEmpty());
    }

    @Test
    void limitaCadastroPorIpERespeitaMaxChaves() {
        var relogio = new RelogioMutavel(Instant.parse("2026-11-30T12:00:00Z"));
        var limitador = new LimitadorTaxaAuth(relogio, 5, 30, 2, 120, 3);

        assertTrue(limitador.consumirCadastro("10.0.0.1").isEmpty());
        assertTrue(limitador.consumirCadastro("10.0.0.1").isEmpty());
        var bloqueado = limitador.consumirCadastro("10.0.0.1");
        assertTrue(bloqueado.isPresent());
        assertEquals(120L, bloqueado.getAsLong());

        assertTrue(limitador.consumirCadastro("10.0.0.2").isEmpty());
        assertTrue(limitador.consumirCadastro("10.0.0.3").isEmpty());
        assertTrue(limitador.consumirCadastro("10.0.0.4").isEmpty());
        assertTrue(limitador.totalChavesAtivas() <= 3);
    }
}
