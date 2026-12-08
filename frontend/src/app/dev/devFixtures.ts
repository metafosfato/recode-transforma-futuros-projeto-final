import type { DadosGestao } from '../../features/gestao/gestao.types';
import type { Formacao, Modalidade, Organizacao, Turma } from '../../shared/types/ofertas';

export type ModoDevFixture = 'demo' | 'worst' | 'empty' | 'one' | 'huge';

const prefixoDesc =
  'Formação prática voltada para pessoas adultas que buscam autonomia digital, organização financeira e atendimento ao público em negócios locais com apoio da equipe ';
// `prefixoDesc.length` é 158: colocar a sequência ZWJ logo após garante que `slice(0, 160)` corte no meio dos code points
const descricaoComEmojiNoCorte =
  `${prefixoDesc}👩🏽‍💻 presencial e remota.\n\nInclui texto literal <script>alert(1)</script> &amp; **negrito** para validar escape seguro, além de exercícios semanais acompanhados por mentoria comunitária até a apresentação final dos projetos em grupo para avaliação coletiva.`;

const hojeBase = new Date();

function dataFutura(dias: number): string {
  const d = new Date(hojeBase.getTime() + dias * 86_400_000);
  return d.toISOString().slice(0, 10);
}

function criarMilRegistros(): DadosGestao {
  const areas = ['Tecnologia', 'Carreira', 'Empreendedorismo', 'Cidadania Digital', 'Economia Solidária'] as const;
  const mods: readonly Modalidade[] = ['ONLINE', 'PRESENCIAL', 'HIBRIDA'];

  const organizacoes: Organizacao[] = Array.from({ length: 40 }, (_, i) => ({
    id: i + 1,
    nome: `Organização Comunitária Polo ${String(i + 1).padStart(2, '0')}`,
    cidade: `Cidade Região ${i + 1}, RS`,
    email: `contato.polo${i + 1}@example.org`,
    telefone: `(51) 99000-${String(1000 + i).padStart(4, '0')}`,
    status: 'APROVADA',
  }));

  const formacoes: Formacao[] = Array.from({ length: 120 }, (_, i) => {
    const area = areas[i % areas.length] ?? 'Tecnologia';
    return {
      id: i + 1,
      organizacaoId: (i % 40) + 1,
      titulo: `Formação Modular de Capacitação ${String(i + 1).padStart(3, '0')}`,
      area,
      cargaHoraria: 16 + (i % 6) * 8,
      descricao: `Turmas estruturadas em encontros práticos para jovens e adultos sobre ${area.toLocaleLowerCase('pt-BR')} no polo ${i + 1}.`,
    };
  });

  const turmas: Turma[] = Array.from({ length: 1000 }, (_, i) => {
    const modalidade = mods[i % mods.length] ?? 'ONLINE';
    const vagas = 10 + (i % 45);
    return {
      id: i + 1,
      formacaoId: (i % 120) + 1,
      inicio: dataFutura(5 + (i % 360)),
      horario: 'Terças e quintas, 19h às 21h',
      localAula: modalidade === 'ONLINE' ? null : `Polo Comunitário ${i + 1} — Sala ${(i % 8) + 1}`,
      modalidade,
      vagas,
      vagasDisponiveis: vagas,
      status: 'ABERTA',
    };
  });

  return { organizacoes, formacoes, turmas };
}

export interface FixturesDevMap {
  worst: DadosGestao;
  empty: DadosGestao;
  one: DadosGestao;
  readonly huge: DadosGestao;
}

export const FIXTURES_DEV: FixturesDevMap = {
  worst: {
    organizacoes: [
      {
        id: 1,
        nome: 'Federação Intermunicipal de Educação Comunitária Wiśniewska-Kowalczyk & Oberhauser-Wettstein do Sul',
        cidade: 'Vila Bela da Santíssima Trindade — Região Metropolitana da Fronteira Oeste, MT',
        email: 'bartholomew.fitzgerald+inscricoes-adultos-noturno@northwind-industries-holdings.example.org',
        telefone: '(65) 99999-0001',
        status: 'APROVADA',
      },
      {
        id: 2,
        nome: 'Jo',
        cidade: 'Ijuí',
        email: 'a@b.test',
        telefone: null,
        status: 'APROVADA',
      },
      {
        id: 3,
        nome: "👩🏽‍💻 Coletivo Seán O'Brien-Ó Súilleabháin de la Cruz",
        cidade: 'São-José-do-Vale-do-Rio-Preto/Subdistrito-Norte-Industrial, RJ',
        email: 'secretaria.academica@polo.regional.educacao.comunitaria.example.test',
        telefone: '(24) 98888-1234',
        status: 'PENDENTE',
      },
      {
        id: 4,
        nome: 'Instituto Đặng Thị Ngọc Hân <Educação & Cidadania>',
        cidade: 'نور الهدى عبد الرحمن — Pelotas, RS',
        email: 'coordenacao.pedagogica.educacao.continuada.para.adultos.18plus@rede-metropolitana-de-formacao-tecnologica.example.org',
        telefone: '(53) 99777-4321',
        status: 'APROVADA',
      },
    ],
    formacoes: [
      {
        id: 1,
        organizacaoId: 1,
        titulo: 'Capacitação Profissionalizante Intensiva em Administração Financeira, Planilhas Eletrônicas e Atendimento Digital para Empreendedores Locais',
        area: 'Empreendedorismo Comunitário, Economia Solidária e Gestão de Microempresas',
        cargaHoraria: 1000,
        descricao: descricaoComEmojiNoCorte,
      },
      {
        id: 2,
        organizacaoId: 3,
        titulo: 'Desenvolvimento Web com Internacionalização/Benachrichtigungseinstellungen e Acessibilidade',
        area: 'Infraestrutura-de-Redes-e-Segurança-da-Informação',
        cargaHoraria: 1,
        descricao: 'Curso prático.',
      },
      {
        id: 3,
        organizacaoId: 2,
        titulo: 'Informática Básica',
        area: 'Tecnologia',
        cargaHoraria: 20,
        descricao: 'Introdução ao uso seguro do computador, navegação web e editoração de textos no cotidiano.',
      },
      {
        id: 4,
        organizacaoId: 3,
        titulo: 'Informática Básica',
        area: 'Tecnologia',
        cargaHoraria: 40,
        descricao: 'Segunda oferta com mesmo título em organização distinta para testar desambiguação em seletores.',
      },
      {
        id: 5,
        organizacaoId: 4,
        titulo: 'Oficina Đặng Thị Ngọc Hân: Leitura Crítica & <Cidadania Digital>',
        area: 'Cidadania',
        cargaHoraria: 120,
        descricao: 'Exercícios com textos em múltiplos idiomas, checagem de fontes e segurança de contas pessoais.',
      },
    ],
    turmas: [
      {
        id: 1,
        formacaoId: 1,
        inicio: dataFutura(12),
        horario: 'Segundas, quartas e sextas, 18h30 às 21h45 (com plantão de dúvidas aos sábados)',
        localAula: 'Av. Governador Júlio José de Campos, 1450 — Bloco B, Sala Multimídia 03, Vila Bela',
        modalidade: 'HIBRIDA',
        vagas: 1,
        vagasDisponiveis: 1,
        status: 'ABERTA',
      },
      {
        id: 2,
        formacaoId: 2,
        inicio: dataFutura(24),
        horario: 'Sábados, 9h às 12h',
        localAula: null,
        modalidade: 'ONLINE',
        vagas: 500,
        vagasDisponiveis: 500,
        status: 'ABERTA',
      },
      {
        id: 3,
        formacaoId: 3,
        inicio: dataFutura(30),
        horario: 'Terças, 19h às 21h',
        localAula: 'Rua do Comércio, 95 — Ijuí',
        modalidade: 'PRESENCIAL',
        vagas: 15,
        vagasDisponiveis: 0,
        status: 'LOTADA',
      },
      {
        id: 4,
        formacaoId: 4,
        inicio: dataFutura(45),
        horario: 'Quintas, 19h às 21h',
        localAula: null,
        modalidade: 'ONLINE',
        vagas: 30,
        vagasDisponiveis: 18,
        status: 'ABERTA',
      },
      {
        id: 5,
        formacaoId: 5,
        inicio: dataFutura(60),
        horario: 'Quartas, 18h às 20h30',
        localAula: 'Praça Coronel Pedro Osório, 210 — Pelotas',
        modalidade: 'HIBRIDA',
        vagas: 18,
        vagasDisponiveis: 12,
        status: 'ABERTA',
      },
      {
        id: 6,
        formacaoId: 1,
        inicio: '2024-05-10',
        horario: 'Sábados, 14h às 17h',
        localAula: 'Sala 01 — Centro Comunitário',
        modalidade: 'PRESENCIAL',
        vagas: 20,
        vagasDisponiveis: 20,
        status: 'ABERTA',
      },
    ],
  },
  empty: { organizacoes: [], formacoes: [], turmas: [] },
  one: {
    organizacoes: [
      {
        id: 1,
        nome: 'Instituto Horizonte',
        cidade: 'Porto Alegre, RS',
        email: 'horizonte@example.org',
        telefone: '(51) 99999-0101',
        status: 'APROVADA',
      },
    ],
    formacoes: [
      {
        id: 1,
        organizacaoId: 1,
        titulo: 'Informática para o dia a dia',
        area: 'Tecnologia',
        cargaHoraria: 1,
        descricao: 'Encontro único de revisão para avaliar o comportamento de pluralização e grade com um único cartão.',
      },
    ],
    turmas: [
      {
        id: 1,
        formacaoId: 1,
        inicio: dataFutura(10),
        horario: 'Quinta-feira, 19h às 20h',
        localAula: null,
        modalidade: 'ONLINE',
        vagas: 1,
        vagasDisponiveis: 1,
        status: 'ABERTA',
      },
    ],
  },
  get huge() {
    return criarMilRegistros();
  },
};
