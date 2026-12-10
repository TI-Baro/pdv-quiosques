import { z } from 'zod';

// Validação das variáveis de ambiente no boot: se faltar/estiver errado,
// o processo falha cedo e explícito, em vez de quebrar em runtime.
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3333),
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z
    .string()
    .default('postgresql://pdv:pdv@localhost:5440/pdv?schema=public'),
  TI9_ADAPTER: z.enum(['mock', 'real']).default('mock'),
  TI9_MOCK_FALHA_PCT: z.coerce.number().min(0).max(100).default(0),
  TI9_MOCK_LATENCIA_MS: z.coerce.number().min(0).default(250),
  // Intervalo da sincronização agendada do catálogo, em minutos. 0 = desativada.
  CATALOGO_SYNC_INTERVALO_MIN: z.coerce.number().min(0).default(0),

  // Limites da venda. Acima deles é preciso liberação de supervisor.
  // ponytail: por env agora; migram para a tabela `configuracao` editável no
  // painel na Etapa 8.
  VENDA_VALOR_MAX_CENTAVOS: z.coerce.number().int().positive().default(200_000), // R$ 2.000,00
  VENDA_QTD_MAX_ITEM: z.coerce.number().int().positive().default(20),
  MAIORIDADE: z.coerce.number().int().positive().default(18),

  // Fila de envio ao Ti9.
  FILA_INTERVALO_MS: z.coerce.number().int().positive().default(5_000), // poll do worker
  FILA_LOTE: z.coerce.number().int().positive().default(10), // vendas por ciclo
  FILA_MAX_TENTATIVAS: z.coerce.number().int().positive().default(5),
  FILA_BACKOFF_BASE_MS: z.coerce.number().int().positive().default(2_000),
  FILA_BACKOFF_MAX_MS: z.coerce.number().int().positive().default(300_000), // teto 5 min

  // Verificação de identidade.
  VERIFICADOR: z.enum(['cpf_data_nascimento']).default('cpf_data_nascimento'),
  VERIF_MAX_TENTATIVAS: z.coerce.number().int().positive().default(5),
  VERIF_JANELA_MIN: z.coerce.number().int().positive().default(15), // janela de bloqueio
  SESSAO_VERIF_TTL_MIN: z.coerce.number().int().positive().default(10),

  // Painel/auth. Em dev, AUTH_FAKE_LOGIN=true libera login fake (sem Authentik).
  SESSION_SECRET: z.string().min(16).default('dev-session-secret-troque-em-producao'),
  // 'false' precisa desligar de verdade (z.coerce.boolean trataria "false" como true).
  AUTH_FAKE_LOGIN: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  // Retenção da imagem de assinatura (LGPD). Job de limpeza na Etapa 9.
  RETENCAO_ASSINATURA_DIAS: z.coerce.number().int().positive().default(90),
});

export const env = schema.parse(process.env);
export type Env = z.infer<typeof schema>;
