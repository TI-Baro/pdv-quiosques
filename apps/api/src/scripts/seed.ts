// Popula o catálogo local a partir do adapter Ti9 (mock por padrão).
// Uso: npm run db:seed  (com o Postgres no ar e migrations aplicadas)
import { prisma } from '../db/prisma';
import { sincronizarCatalogo } from '../modules/catalogo/catalogo.service';

const sync = await sincronizarCatalogo('manual');
const total = await prisma.produto.count();
console.log(`Sincronização ${sync.status}: ${sync.qtdItens} itens do Ti9, ${total} produtos no catálogo.`);
await prisma.$disconnect();
