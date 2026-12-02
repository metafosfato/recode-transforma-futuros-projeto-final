package br.com.ponte.auth;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Locale;
import java.util.Map;
import java.util.OptionalLong;

@Component
public class LimitadorTaxaAuth {
    public enum ResultadoLogin { SUCESSO, FALHA, ABORTADO }

    private static final class Balde {
        final ArrayDeque<Instant> registros = new ArrayDeque<>();
        Instant ultimoAcesso = Instant.EPOCH;
    }

    private final Clock clock;
    private final int loginEmailMax;
    private final int loginIpMax;
    private final int cadastroIpMax;
    private final Duration janela;
    private final int maxChaves;
    private final Map<String, Balde> baldes = new HashMap<>();
    private final Map<String, Integer> verificacoesEmAndamento = new HashMap<>();

    @Autowired
    public LimitadorTaxaAuth(
            Clock clock,
            @Value("${ponte.ratelimit.login-email-max:5}") int loginEmailMax,
            @Value("${ponte.ratelimit.login-ip-max:30}") int loginIpMax,
            @Value("${ponte.ratelimit.cadastro-ip-max:10}") int cadastroIpMax,
            @Value("${ponte.ratelimit.janela-segundos:900}") long janelaSegundos,
            @Value("${ponte.ratelimit.max-chaves:10000}") int maxChaves
    ) {
        this.clock = clock;
        this.loginEmailMax = Math.max(1, loginEmailMax);
        this.loginIpMax = Math.max(1, loginIpMax);
        this.cadastroIpMax = Math.max(1, cadastroIpMax);
        this.janela = Duration.ofSeconds(Math.max(1L, janelaSegundos));
        this.maxChaves = Math.max(1, maxChaves);
    }

    public synchronized OptionalLong reservarLogin(String ip, String email) {
        Instant agora = clock.instant();
        String chaveIp = chaveLoginIp(ip);
        String chaveEmail = chaveLoginEmail(email);
        long espera = Math.max(consultarEspera(chaveIp, loginIpMax, agora),
                consultarEspera(chaveEmail, loginEmailMax, agora));
        if (espera > 0) {
            return OptionalLong.of(espera);
        }
        verificacoesEmAndamento.merge(chaveIp, 1, Integer::sum);
        verificacoesEmAndamento.merge(chaveEmail, 1, Integer::sum);
        return OptionalLong.empty();
    }

    public synchronized void concluirLogin(String ip, String email, ResultadoLogin resultado) {
        String chaveIp = chaveLoginIp(ip);
        String chaveEmail = chaveLoginEmail(email);
        liberarVerificacao(chaveIp);
        liberarVerificacao(chaveEmail);
        if (resultado == ResultadoLogin.FALHA) {
            Instant agora = clock.instant();
            registrar(chaveIp, agora);
            registrar(chaveEmail, agora);
        } else if (resultado == ResultadoLogin.SUCESSO) {
            baldes.remove(chaveEmail);
        }
    }

    private void liberarVerificacao(String chave) {
        verificacoesEmAndamento.computeIfPresent(chave, (k, total) -> total == 1 ? null : total - 1);
    }

    public synchronized OptionalLong consumirCadastro(String ip) {
        Instant agora = clock.instant();
        String chave = "cadastro:ip:" + normalizar(ip);
        Balde balde = obterBalde(chave, agora);
        if (balde.registros.size() >= cadastroIpMax) {
            return OptionalLong.of(calcularEspera(balde, agora));
        }
        balde.registros.addLast(agora);
        balde.ultimoAcesso = agora;
        return OptionalLong.empty();
    }

    public synchronized int totalChavesAtivas() {
        return baldes.size();
    }

    private long consultarEspera(String chave, int limite, Instant agora) {
        Balde balde = baldes.get(chave);
        int falhas = 0;
        if (balde != null) {
            expirar(balde, agora);
            falhas = balde.registros.size();
            if (falhas >= limite) {
                return calcularEspera(balde, agora);
            }
            if (falhas == 0) {
                baldes.remove(chave);
            }
        }
        return falhas + verificacoesEmAndamento.getOrDefault(chave, 0) >= limite ? 1L : 0L;
    }

    private void registrar(String chave, Instant agora) {
        Balde balde = obterBalde(chave, agora);
        balde.registros.addLast(agora);
        balde.ultimoAcesso = agora;
    }

    private Balde obterBalde(String chave, Instant agora) {
        Balde balde = baldes.get(chave);
        if (balde == null) {
            garantirCapacidade(agora);
            balde = new Balde();
            baldes.put(chave, balde);
        }
        expirar(balde, agora);
        return balde;
    }

    private void garantirCapacidade(Instant agora) {
        if (baldes.size() < maxChaves) {
            return;
        }
        String chaveMaisAntiga = null;
        Instant acessoMaisAntigo = Instant.MAX;

        Iterator<Map.Entry<String, Balde>> it = baldes.entrySet().iterator();
        while (it.hasNext()) {
            Map.Entry<String, Balde> entrada = it.next();
            Balde balde = entrada.getValue();
            expirar(balde, agora);
            if (balde.registros.isEmpty()) {
                it.remove();
                continue;
            }
            if (balde.ultimoAcesso.isBefore(acessoMaisAntigo)) {
                acessoMaisAntigo = balde.ultimoAcesso;
                chaveMaisAntiga = entrada.getKey();
            }
        }
        if (baldes.size() >= maxChaves && chaveMaisAntiga != null) {
            baldes.remove(chaveMaisAntiga);
        }
    }

    private void expirar(Balde balde, Instant agora) {
        Instant corte = agora.minus(janela);
        while (!balde.registros.isEmpty() && !balde.registros.peekFirst().isAfter(corte)) {
            balde.registros.removeFirst();
        }
    }

    private long calcularEspera(Balde balde, Instant agora) {
        Instant maisAntigo = balde.registros.peekFirst();
        if (maisAntigo == null) {
            return 1L;
        }
        Instant liberacao = maisAntigo.plus(janela);
        long segundos = Duration.between(agora, liberacao).getSeconds();
        return Math.max(1L, segundos);
    }

    private static String chaveLoginIp(String ip) {
        return "login:ip:" + normalizar(ip);
    }

    private static String chaveLoginEmail(String email) {
        return "login:email:" + normalizar(email);
    }

    private static String normalizar(String valor) {
        if (valor == null || valor.isBlank()) {
            return "desconhecido";
        }
        return valor.strip().toLowerCase(Locale.ROOT);
    }
}
