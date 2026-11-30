package br.com.ponte;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Iterator;
import java.util.Locale;
import java.util.Map;
import java.util.OptionalLong;
import java.util.concurrent.ConcurrentHashMap;

@Component
class LimitadorTaxaAuth {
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
    private final ConcurrentHashMap<String, Balde> baldes = new ConcurrentHashMap<>();

    @Autowired
    LimitadorTaxaAuth(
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

    OptionalLong verificarLogin(String ip, String email) {
        Instant agora = clock.instant();
        long esperaIp = consultarEspera(chaveLoginIp(ip), loginIpMax, agora);
        long esperaEmail = consultarEspera(chaveLoginEmail(email), loginEmailMax, agora);
        long maior = Math.max(esperaIp, esperaEmail);
        return maior > 0 ? OptionalLong.of(maior) : OptionalLong.empty();
    }

    void registrarFalhaLogin(String ip, String email) {
        Instant agora = clock.instant();
        registrar(chaveLoginIp(ip), agora);
        registrar(chaveLoginEmail(email), agora);
    }

    void limparFalhasLogin(String email) {
        baldes.remove(chaveLoginEmail(email));
    }

    OptionalLong consumirCadastro(String ip) {
        Instant agora = clock.instant();
        String chave = "cadastro:ip:" + normalizar(ip);
        garantirCapacidade(agora);
        Balde balde = baldes.computeIfAbsent(chave, k -> new Balde());
        synchronized (balde) {
            expirar(balde, agora);
            if (balde.registros.size() >= cadastroIpMax) {
                return OptionalLong.of(calcularEspera(balde, agora));
            }
            balde.registros.addLast(agora);
            balde.ultimoAcesso = agora;
            return OptionalLong.empty();
        }
    }

    int totalChavesAtivas() {
        return baldes.size();
    }

    private long consultarEspera(String chave, int limite, Instant agora) {
        Balde balde = baldes.get(chave);
        if (balde == null) {
            return 0L;
        }
        synchronized (balde) {
            expirar(balde, agora);
            if (balde.registros.isEmpty()) {
                baldes.remove(chave, balde);
                return 0L;
            }
            if (balde.registros.size() >= limite) {
                return calcularEspera(balde, agora);
            }
            return 0L;
        }
    }

    private void registrar(String chave, Instant agora) {
        garantirCapacidade(agora);
        Balde balde = baldes.computeIfAbsent(chave, k -> new Balde());
        synchronized (balde) {
            expirar(balde, agora);
            balde.registros.addLast(agora);
            balde.ultimoAcesso = agora;
        }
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
            synchronized (balde) {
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
