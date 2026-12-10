import { describe, expect, it } from 'vitest';
import type { ClienteTi9 } from '../../adapters/ti9/tipos';
import { avaliarBloqueio } from './bloqueio';
import { criarSessao, encerrarSessao, lerSessao } from './sessao';
import { CpfDataNascimentoVerifier } from './verifier';

describe('avaliarBloqueio', () => {
  it('bloqueia ao atingir o máximo', () => {
    expect(avaliarBloqueio(2, 3)).toBe(false);
    expect(avaliarBloqueio(3, 3)).toBe(true);
    expect(avaliarBloqueio(4, 3)).toBe(true);
  });
});

const cliente: ClienteTi9 = {
  idTi9: 'TI9-CLI-001',
  nomeCompleto: 'Helena Costa',
  cpf: '11144477735',
  numeroSocio: 'QB-1024',
  dataNascimento: '1985-03-12',
};

describe('CpfDataNascimentoVerifier', () => {
  const v = new CpfDataNascimentoVerifier();

  it('aceita data de nascimento correta', () => {
    expect(v.verificar(cliente, { dataNascimento: '1985-03-12' })).toBe(true);
  });

  it('rejeita data errada ou ausente', () => {
    expect(v.verificar(cliente, { dataNascimento: '1985-03-13' })).toBe(false);
    expect(v.verificar(cliente, {})).toBe(false);
  });
});

describe('sessão verificada (store em memória)', () => {
  const dados = {
    clienteRef: 'TI9-CLI-001',
    comandaId: 'TI9-CMD-001',
    dataNascimento: '1985-03-12',
    primeiroNome: 'Helena',
    cpfMascarado: '***.444.777-**',
  };

  it('cria e lê', () => {
    const token = criarSessao(dados, 60_000);
    expect(lerSessao(token)?.clienteRef).toBe('TI9-CLI-001');
  });

  it('expira', () => {
    const token = criarSessao(dados, -1);
    expect(lerSessao(token)).toBeNull();
  });

  it('encerra', () => {
    const token = criarSessao(dados, 60_000);
    encerrarSessao(token);
    expect(lerSessao(token)).toBeNull();
  });
});
