import { z } from 'zod';

// Identificação do cliente no totem: CPF ou número de sócio (busca exata).
// Compartilhado porque o front monta e o back valida o mesmo formato.
export const identificadorClienteSchema = z.object({
  tipo: z.enum(['cpf', 'socio']),
  valor: z.string().trim().min(1),
});
export type IdentificadorCliente = z.infer<typeof identificadorClienteSchema>;
