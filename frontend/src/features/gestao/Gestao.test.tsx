import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { DadosGestao } from './gestao.types';
import type { UsuarioAutenticado } from '../../shared/types/sessao';
import { Gestao } from './Gestao';

const admin: UsuarioAutenticado = {
  id: 1,
  nome: 'Coordenação',
  papel: 'ADMIN',
  organizacaoId: null,
};

const dadosBase: DadosGestao = {
  organizacoes: [
    {
      id: 1,
      nome: 'Instituto Horizonte',
      cidade: 'Porto Alegre, RS',
      email: 'horizonte@example.org',
      telefone: '(51) 99999-0000',
      status: 'APROVADA',
    },
  ],
  formacoes: [
    {
      id: 10,
      organizacaoId: 1,
      titulo: 'Informática Básica',
      area: 'Tecnologia',
      cargaHoraria: 20,
      descricao: 'Curso introdutório para adultos.',
    },
  ],
  turmas: [
    {
      id: 100,
      formacaoId: 10,
      inicio: '2030-06-10',
      horario: 'Terças, 19h',
      localAula: null,
      modalidade: 'ONLINE',
      vagas: 25,
      vagasDisponiveis: 25,
      status: 'ABERTA',
    },
  ],
};

describe('Gestao', () => {
  it('suporta WAI-ARIA APG Tabs com roving tabIndex e setas/Home/End', async () => {
    const user = userEvent.setup();
    render(
      <Gestao
        dados={dadosBase}
        usuario={admin}
        salvar={vi.fn()}
        excluir={vi.fn()}
        alterarStatusOrganizacao={vi.fn()}
        carregarInscritos={vi.fn()}
      />,
    );

    const tablist = screen.getByRole('tablist', { name: 'Etapas de cadastro' });
    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs).toHaveLength(3);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[0]).toHaveAttribute('tabindex', '0');
    expect(tabs[1]).toHaveAttribute('aria-selected', 'false');
    expect(tabs[1]).toHaveAttribute('tabindex', '-1');

    tabs[0]!.focus();
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(tabs[1]);
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[1]).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'aba-formacoes');

    await user.keyboard('{End}');
    expect(document.activeElement).toBe(tabs[2]);
    expect(tabs[2]).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(tabs[0]);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(tabs[2]);
    expect(tabs[2]).toHaveAttribute('aria-selected', 'true');
  });

  it('rejeita números fracionários em cargaHoraria e vagas antes de chamar salvar', async () => {
    const user = userEvent.setup();
    const salvarSpy = vi.fn();
    render(
      <Gestao
        dados={dadosBase}
        usuario={admin}
        salvar={salvarSpy}
        excluir={vi.fn()}
        alterarStatusOrganizacao={vi.fn()}
        carregarInscritos={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('tab', { name: /Formações/i }));
    await user.click(screen.getByRole('button', { name: 'Nova formação' }));

    const campoCarga = screen.getByLabelText('Carga horária em horas');
    expect(campoCarga).toHaveAttribute('step', '1');
    expect(campoCarga).toHaveAttribute('inputmode', 'numeric');

    await user.type(screen.getByLabelText('Título'), 'Curso Teste');
    await user.selectOptions(screen.getByLabelText('Organização'), '1');
    await user.type(screen.getByLabelText('Área'), 'Tecnologia');
    await user.type(campoCarga, '12.5');
    await user.type(screen.getByLabelText('Descrição'), 'Descrição válida');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(screen.getByText('Informe um número inteiro sem casas decimais.')).toBeInTheDocument();
    expect(salvarSpy).not.toHaveBeenCalled();

    await user.click(screen.getByRole('tab', { name: /Turmas/i }));
    await user.click(screen.getByRole('button', { name: 'Nova turma' }));
    const campoVagas = screen.getByLabelText('Vagas');
    expect(campoVagas).toHaveAttribute('step', '1');
    expect(campoVagas).toHaveAttribute('inputmode', 'numeric');

    await user.selectOptions(screen.getByLabelText('Formação'), '10');
    await user.type(screen.getByLabelText('Início'), '2030-08-01');
    await user.type(screen.getByLabelText('Dias e horário'), 'Segundas, 19h');
    await user.selectOptions(screen.getByLabelText('Modalidade'), 'ONLINE');
    await user.type(campoVagas, '24.5');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(screen.getByText('Informe um número inteiro sem casas decimais.')).toBeInTheDocument();
    expect(salvarSpy).not.toHaveBeenCalled();
  });

  it('move foco pós-exclusão para statusRef e nunca para document.body', async () => {
    const user = userEvent.setup();
    const excluirSpy = vi.fn().mockResolvedValue({ sincronizado: true });
    const { rerender } = render(
      <Gestao
        dados={dadosBase}
        usuario={admin}
        salvar={vi.fn()}
        excluir={excluirSpy}
        alterarStatusOrganizacao={vi.fn()}
        carregarInscritos={vi.fn()}
      />,
    );

    const botaoExcluir = screen.getByRole('button', { name: 'Excluir Instituto Horizonte' });
    await user.click(botaoExcluir);

    await user.click(screen.getByRole('button', { name: 'Confirmar exclusão' }));
    expect(excluirSpy).toHaveBeenCalledWith('organizacoes', 1);

    rerender(
      <Gestao
        dados={{ ...dadosBase, organizacoes: [] }}
        usuario={admin}
        salvar={vi.fn()}
        excluir={excluirSpy}
        alterarStatusOrganizacao={vi.fn()}
        carregarInscritos={vi.fn()}
      />,
    );

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Registro excluído.');
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement).toBe(status);
  });
});
