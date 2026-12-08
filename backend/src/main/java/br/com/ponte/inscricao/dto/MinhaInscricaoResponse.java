package br.com.ponte.inscricao.dto;

import java.sql.Timestamp;
import java.time.LocalDate;

public record MinhaInscricaoResponse(
        long id,
        long turmaId,
        String status,
        Timestamp criadoEm,
        String titulo,
        String area,
        int cargaHoraria,
        LocalDate inicio,
        String horario,
        String localAula,
        String modalidade,
        String turmaStatus,
        String organizacaoNome,
        String organizacaoCidade,
        String organizacaoEmail,
        String organizacaoTelefone
) {}
