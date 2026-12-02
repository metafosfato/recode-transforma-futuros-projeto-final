package br.com.ponte.auth;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.OptionalLong;

import static br.com.ponte.auth.LimitadorTaxaAuth.ResultadoLogin.ABORTADO;
import static br.com.ponte.auth.LimitadorTaxaAuth.ResultadoLogin.FALHA;
import static br.com.ponte.auth.LimitadorTaxaAuth.ResultadoLogin.SUCESSO;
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
    void bloqueiaAposCincoFalhasPorEmail() {
        var relogio = new RelogioMutavel(Instant.parse("2026-11-30T12:00:00Z"));
        var limitador = new LimitadorTaxaAuth(relogio, 5, 30, 10, 900, 1000);

        for (int i = 0; i < 5; i++) {
            assertTrue(limitador.reservarLogin("10.0.0.1", "aluna@example.org").isEmpty());
            limitador.concluirLogin("10.0.0.1", "aluna@example.org", FALHA);
        }

        var espera = limitador.reservarLogin("10.0.0.2", "ALUNA@example.org");
        assertTrue(espera.isPresent());
        assertEquals(900L, espera.getAsLong());
    }

    @Test
    void bloqueiaPorIpMesmoVariandoEmailsELiberaAposJanela() {
        var relogio = new RelogioMutavel(Instant.parse("2026-11-30T12:00:00Z"));
        var limitador = new LimitadorTaxaAuth(relogio, 5, 3, 2, 60, 1000);

        for (int i = 0; i < 3; i++) {
            String email = "user" + i + "@example.org";
            assertTrue(limitador.reservarLogin("192.168.1.10", email).isEmpty());
            limitador.concluirLogin("192.168.1.10", email, FALHA);
        }

        var bloqueado = limitador.reservarLogin("192.168.1.10", "outro@example.org");
        assertTrue(bloqueado.isPresent());
        assertEquals(60L, bloqueado.getAsLong());

        relogio.avancarSegundos(61);
        assertTrue(limitador.reservarLogin("192.168.1.10", "outro@example.org").isEmpty());
    }

    @Test
    void contabilizaVerificacoesEmAndamentoPorEmailEIp() {
        var relogio = new RelogioMutavel(Instant.parse("2026-11-30T12:00:00Z"));
        var limitador = new LimitadorTaxaAuth(relogio, 1, 1, 2, 60, 1000);

        assertTrue(limitador.reservarLogin("10.0.0.1", "aluna@example.org").isEmpty());
        assertEquals(OptionalLong.of(1), limitador.reservarLogin("10.0.0.2", "ALUNA@example.org"));
        assertEquals(OptionalLong.of(1), limitador.reservarLogin("10.0.0.1", "outra@example.org"));

        limitador.concluirLogin("10.0.0.1", "aluna@example.org", ABORTADO);
        assertTrue(limitador.reservarLogin("10.0.0.1", "aluna@example.org").isEmpty());
    }

    @Test
    void sucessoLimpaFalhasDoEmailEPreservaOutrasVerificacoesAtivas() {
        var relogio = new RelogioMutavel(Instant.parse("2026-11-30T12:00:00Z"));
        var limitador = new LimitadorTaxaAuth(relogio, 3, 1, 2, 60, 1000);
        String email = "aluna@example.org";

        assertTrue(limitador.reservarLogin("10.0.0.1", email).isEmpty());
        limitador.concluirLogin("10.0.0.1", email, FALHA);
        assertTrue(limitador.reservarLogin("10.0.0.2", email).isEmpty());
        assertTrue(limitador.reservarLogin("10.0.0.3", email).isEmpty());
        limitador.concluirLogin("10.0.0.2", email, SUCESSO);

        assertEquals(OptionalLong.of(60), limitador.reservarLogin("10.0.0.1", email));
        assertTrue(limitador.reservarLogin("10.0.0.2", email).isEmpty());
        assertTrue(limitador.reservarLogin("10.0.0.4", email).isEmpty());
        assertEquals(OptionalLong.of(1), limitador.reservarLogin("10.0.0.5", email));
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
