package br.com.ponte.compartilhado;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;

import java.sql.Date;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.Map;
import java.util.Objects;

public final class JdbcMappers {
    private JdbcMappers() {}

    public static long inserirComChave(JdbcClient jdbc, String sql, Map<String, ?> params) {
        var chaves = new GeneratedKeyHolder();
        jdbc.sql(sql).params(params).update(chaves, "id");
        Number key = Objects.requireNonNull(chaves.getKey(), "Chave gerada ausente.");
        return key.longValue();
    }

    public static Long getNullableLong(ResultSet rs, String coluna) throws SQLException {
        long valor = rs.getLong(coluna);
        return rs.wasNull() ? null : valor;
    }

    public static Integer getNullableInt(ResultSet rs, String coluna) throws SQLException {
        int valor = rs.getInt(coluna);
        return rs.wasNull() ? null : valor;
    }

    public static LocalDate getLocalDate(ResultSet rs, String coluna) throws SQLException {
        Date data = rs.getDate(coluna);
        return data != null ? data.toLocalDate() : null;
    }

    public static String stripOrNull(String texto) {
        return texto != null && !texto.isBlank() ? texto.strip() : null;
    }
}
