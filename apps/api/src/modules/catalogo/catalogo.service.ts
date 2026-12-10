import { Prisma } from '@prisma/client';
import { getTi9Adapter } from '../../adapters/ti9';
import { prisma } from '../../db/prisma';
import { mesclarProdutoParaUpsert } from './merge';

/**
 * Sincroniza o catálogo local a partir do Ti9. Upsert item a item preservando
 * flags locais (merge), desativa itens que sumiram do Ti9, e registra o
 * resultado em sincronizacao_catalogo. Tudo atômico via transação.
 */
export async function sincronizarCatalogo(origem: 'manual' | 'agendada') {
  const sync = await prisma.sincronizacaoCatalogo.create({
    data: { status: 'executando', origem },
  });

  try {
    const itens = await getTi9Adapter().listarItens();
    const existentes = await prisma.produto.findMany({
      select: { ti9Id: true, restritoIdade: true, exigeLiberacao: true },
    });
    const porTi9 = new Map(existentes.map((p) => [p.ti9Id, p]));
    const idsTi9 = itens.map((i) => i.idTi9);

    const ops: Prisma.PrismaPromise<unknown>[] = itens.map((item) => {
      const dados = mesclarProdutoParaUpsert(porTi9.get(item.idTi9), item);
      return prisma.produto.upsert({
        where: { ti9Id: item.idTi9 },
        create: { ti9Id: item.idTi9, ...dados },
        update: dados,
      });
    });
    // Itens removidos do Ti9: desativa (soft), não apaga.
    ops.push(
      prisma.produto.updateMany({
        where: { ti9Id: { notIn: idsTi9 }, ativo: true },
        data: { ativo: false },
      }),
    );
    await prisma.$transaction(ops);

    return prisma.sincronizacaoCatalogo.update({
      where: { id: sync.id },
      data: { status: 'ok', concluidaEm: new Date(), qtdItens: itens.length },
    });
  } catch (erro) {
    await prisma.sincronizacaoCatalogo.update({
      where: { id: sync.id },
      data: {
        status: 'erro',
        concluidaEm: new Date(),
        erro: erro instanceof Error ? erro.message : String(erro),
      },
    });
    throw erro;
  }
}

/** Busca rápida por código de barras (só produtos ativos). */
export function buscarProdutoPorCodigoBarras(codigoBarras: string) {
  return prisma.produto.findFirst({ where: { codigoBarras, ativo: true } });
}

/** Normaliza para busca: sem acento, minúsculo. Casa "agua" com "Água". */
export function normalizarBusca(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();
}

/** Filtro puro por nome (acento/caixa-insensível). Testável sem banco. */
export function filtrarProdutosPorNome<T extends { nome: string }>(produtos: T[], termo: string): T[] {
  const alvo = normalizarBusca(termo);
  if (!alvo) return [];
  return produtos.filter((p) => normalizarBusca(p.nome).includes(alvo));
}

/**
 * Busca produtos ativos pelo nome, para o totem.
 * ponytail: teto = carrega todos os ativos e filtra em memória (~54 itens).
 * Upgrade se o catálogo crescer muito: índice full-text/unaccent no Postgres + take.
 */
export async function buscarProdutosPorNome(termo: string) {
  const ativos = await prisma.produto.findMany({ where: { ativo: true }, orderBy: { nome: 'asc' } });
  return filtrarProdutosPorNome(ativos, termo);
}

export function listarProdutos() {
  return prisma.produto.findMany({ orderBy: [{ categoria: 'asc' }, { nome: 'asc' }] });
}

export function editarFlagsProduto(
  id: string,
  flags: { restritoIdade?: boolean; exigeLiberacao?: boolean },
) {
  return prisma.produto.update({ where: { id }, data: flags });
}

export function ultimaSincronizacao() {
  return prisma.sincronizacaoCatalogo.findFirst({ orderBy: { iniciadaEm: 'desc' } });
}
