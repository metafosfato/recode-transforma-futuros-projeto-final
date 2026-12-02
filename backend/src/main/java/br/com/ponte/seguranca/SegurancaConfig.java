package br.com.ponte.seguranca;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextHolderFilter;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.ZoneId;

@Configuration
@EnableWebSecurity
public class SegurancaConfig {
    @Bean
    Clock clock() {
        return Clock.system(ZoneId.of("America/Sao_Paulo"));
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    CsrfTokenRepository csrfTokenRepository() {
        return new HttpSessionCsrfTokenRepository();
    }

    @Bean
    SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            SecurityContextRepository repo,
            CsrfTokenRepository csrfTokens,
            JdbcClient jdbc
    ) throws Exception {
        return http
                .csrf(csrf -> csrf.csrfTokenRepository(csrfTokens))
                .httpBasic(basic -> basic.disable())
                .formLogin(form -> form.disable())
                .logout(logout -> logout.disable())
                .securityContext(sc -> sc.securityContextRepository(repo))
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))
                .addFilterAfter(new RevalidacaoSessaoFilter(jdbc, repo), SecurityContextHolderFilter.class)
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.GET, "/api/saude").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/catalogo", "/api/catalogo/**").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/auth/cadastro", "/api/auth/logout").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/auth/me", "/api/auth/csrf").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/minhas-inscricoes").hasRole("ALUNO")
                        .requestMatchers(HttpMethod.POST, "/api/turmas/*/inscricoes").hasRole("ALUNO")
                        .requestMatchers(HttpMethod.DELETE, "/api/inscricoes/*").hasRole("ALUNO")
                        .requestMatchers(HttpMethod.GET, "/api/turmas/*/inscricoes").hasAnyRole("ADMIN", "ORGANIZACAO")
                        .requestMatchers(HttpMethod.PATCH, "/api/organizacoes/*/status").hasRole("ADMIN")
                        .requestMatchers(
                                "/api/organizacoes",
                                "/api/organizacoes/**",
                                "/api/formacoes",
                                "/api/formacoes/**",
                                "/api/turmas",
                                "/api/turmas/**"
                        ).hasAnyRole("ADMIN", "ORGANIZACAO")
                        .anyRequest().authenticated()
                )
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((req, res, e) -> {
                            res.setStatus(401);
                            res.setCharacterEncoding(StandardCharsets.UTF_8.name());
                            res.setContentType(MediaType.APPLICATION_JSON_VALUE);
                            res.getWriter().write("{\"mensagem\":\"Faça login para continuar.\",\"campos\":{}}");
                        })
                        .accessDeniedHandler((req, res, e) -> {
                            res.setStatus(403);
                            res.setCharacterEncoding(StandardCharsets.UTF_8.name());
                            res.setContentType(MediaType.APPLICATION_JSON_VALUE);
                            res.getWriter().write("{\"mensagem\":\"Você não tem permissão para esta operação.\",\"campos\":{}}");
                        })
                )
                .build();
    }
}
