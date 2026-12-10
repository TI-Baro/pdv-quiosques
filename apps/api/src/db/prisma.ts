import { PrismaClient } from '@prisma/client';

// Cliente único. Conecta de forma preguiçosa na primeira query.
export const prisma = new PrismaClient();
