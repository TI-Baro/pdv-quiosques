import { createHash } from 'node:crypto';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { env } from '../src/config/env';
import { prisma } from '../src/db/prisma';
import { iniciarIdentificacao, verificarIdentidade } from '../src/modules/identidade/identidade.service';
import { lerSessao } from '../src/modules/identidade/sessao';

const temDb = await prisma.$queryRaw`SELECT 1`.then(() => true).catch(() => false);

const CPF_HELENA = '11144477735'; // gerarCpf('111444777')
const cpfHash = createHash('sha256').update(CPF_HELENA).digest('hex');
const ident = { tipo: 'cpf', valor: CPF_HELENA } as const;
const TERMINAL = `testid-${Date.now()}`;

async function limpar() {
  await prisma.tentativaVerificacao.deleteMany({ where: { cpfHash } });
}

describe.skipIf(!temDb)('identidade (integração, requer Postgres)', () => {
  beforeEach(limpar);
  afterEach(() => {
    env.VERIF_MAX_TENTATIVAS = 5;
  });
  afterAll(async () => {
    await limpar();
    await prisma.$disconnect();
  });

  it('iniciar: encontra cliente com comanda e mostra só primeiro nome + CPF mascarado', async () => {
    const r = await iniciarIdentificacao(ident);
    expect(r.status).toBe('ok');
    if (r.status !== 'ok') return;
    expect(r.primeiroNome).toBe('Helena');
    expect(r.cpfMascarado).toBe('***.444.777-**');
    expect(r.metodo).toBe('cpf_data_nascimento');
  });

  it('iniciar: cliente inexistente', async () => {
    expect((await iniciarIdentificacao({ tipo: 'cpf', valor: '00000000000' })).status).toBe(
      'nao_encontrado',
    );
  });

  it('verificar: data correta gera sessão verificada', async () => {
    const r = await verificarIdentidade(ident, { dataNascimento: '1985-03-12' }, TERMINAL);
    expect(r.status).toBe('verificado');
    if (r.status !== 'verificado') return;
    const sessao = lerSessao(r.token);
    expect(sessao?.clienteRef).toBe('TI9-CLI-001');
    expect(sessao?.comandaId).toBeTruthy();
  });

  it('verificar: falhas consecutivas bloqueiam após o máximo', async () => {
    env.VERIF_MAX_TENTATIVAS = 3;
    const errada = { dataNascimento: '1900-01-01' };
    const r1 = await verificarIdentidade(ident, errada, TERMINAL);
    const r2 = await verificarIdentidade(ident, errada, TERMINAL);
    const r3 = await verificarIdentidade(ident, errada, TERMINAL);
    expect(r1).toEqual({ status: 'falha', tentativasRestantes: 2 });
    expect(r2).toEqual({ status: 'falha', tentativasRestantes: 1 });
    expect(r3.status).toBe('bloqueado');

    // Mesmo com a data correta, segue bloqueado dentro da janela.
    const r4 = await verificarIdentidade(ident, { dataNascimento: '1985-03-12' }, TERMINAL);
    expect(r4.status).toBe('bloqueado');
  });
});
