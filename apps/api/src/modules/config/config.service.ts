import { env } from '../../config/env';
import { prisma } from '../../db/prisma';
import type { LimitesVenda } from '../venda/calculo';

const ID = 'global';

/** Configuração atual, com defaults do env quando a linha ainda não existe. */
export async function getConfiguracao() {
  const row = await prisma.configuracao.findUnique({ where: { id: ID } });
  return (
    row ?? {
      id: ID,
      valorMaxCentavos: env.VENDA_VALOR_MAX_CENTAVOS,
      qtdMaxItem: env.VENDA_QTD_MAX_ITEM,
      maioridade: env.MAIORIDADE,
      atualizadoEm: null,
    }
  );
}

export async function atualizarConfiguracao(dados: {
  valorMaxCentavos?: number;
  qtdMaxItem?: number;
  maioridade?: number;
}) {
  const atual = await getConfiguracao();
  return prisma.configuracao.upsert({
    where: { id: ID },
    create: {
      id: ID,
      valorMaxCentavos: dados.valorMaxCentavos ?? atual.valorMaxCentavos,
      qtdMaxItem: dados.qtdMaxItem ?? atual.qtdMaxItem,
      maioridade: dados.maioridade ?? atual.maioridade,
    },
    update: dados,
  });
}

/** Limites usados no cálculo da venda. */
export async function limitesAtuais(): Promise<LimitesVenda> {
  const c = await getConfiguracao();
  return {
    valorMaxCentavos: c.valorMaxCentavos,
    qtdMaxItem: c.qtdMaxItem,
    maioridade: c.maioridade,
  };
}
