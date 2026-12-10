import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requerSupervisor } from '../../auth/painel';
import {
  buscarProdutoPorCodigoBarras,
  buscarProdutosPorNome,
  editarFlagsProduto,
  listarProdutos,
  sincronizarCatalogo,
  ultimaSincronizacao,
} from './catalogo.service';

const paramsCodigo = z.object({ codigoBarras: z.string().min(1) });
const produtosQuery = z.object({ busca: z.string().trim().min(1).optional() });
const paramsId = z.object({ id: z.string().min(1) });
const flagsBody = z
  .object({
    restritoIdade: z.boolean().optional(),
    exigeLiberacao: z.boolean().optional(),
  })
  .refine((v) => v.restritoIdade !== undefined || v.exigeLiberacao !== undefined, {
    message: 'informe ao menos uma flag',
  });

// Prefixo registrado em server.ts: /api/catalogo
export async function catalogoRoutes(app: FastifyInstance) {
  app.get('/produtos', (req) => {
    const { busca } = produtosQuery.parse(req.query);
    return busca ? buscarProdutosPorNome(busca) : listarProdutos();
  });

  app.get('/produtos/codigo/:codigoBarras', async (req, reply) => {
    const { codigoBarras } = paramsCodigo.parse(req.params);
    const produto = await buscarProdutoPorCodigoBarras(codigoBarras);
    if (!produto) return reply.code(404).send({ erro: 'produto_nao_encontrado' });
    return produto;
  });

  app.get('/sincronizacao', async () => (await ultimaSincronizacao()) ?? { status: 'nunca' });

  // Administração do catálogo: exige sessão de supervisor.
  app.post('/sincronizar', { preHandler: requerSupervisor }, () => sincronizarCatalogo('manual'));

  app.patch('/produtos/:id/flags', { preHandler: requerSupervisor }, (req) => {
    const { id } = paramsId.parse(req.params);
    const flags = flagsBody.parse(req.body);
    return editarFlagsProduto(id, flags);
  });
}
