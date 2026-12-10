import { comDigitoEan, gerarCpf } from '@pdv/shared';
import type { ClienteTi9, ComandaTi9, ItemCatalogoTi9 } from './tipos';

// ─── Catálogo ─────────────────────────────────────────────────────────────
// Itens realistas de bar/restaurante. EANs gerados com dígito verificador
// válido (prefixo fictício 789843...). Preços em centavos.

type GrupoItens = { categoria: string; alcool: boolean; itens: [nome: string, preco: number][] };

const GRUPOS: GrupoItens[] = [
  {
    categoria: 'Cervejas',
    alcool: true,
    itens: [
      ['Chopp Pilsen 300ml', 1800],
      ['Chopp Pilsen 500ml', 2600],
      ['Long Neck Lager', 1400],
      ['Long Neck IPA', 1900],
      ['Cerveja Artesanal Weissbier', 2400],
      ['Cerveja Artesanal Red Ale', 2500],
    ],
  },
  {
    categoria: 'Coquetéis',
    alcool: true,
    itens: [
      ['Caipirinha de Limão', 2800],
      ['Caipiroska de Frutas Vermelhas', 3200],
      ['Gin Tônica', 3400],
      ['Aperol Spritz', 3600],
      ['Mojito', 3000],
      ['Negroni', 3800],
    ],
  },
  {
    categoria: 'Vinhos',
    alcool: true,
    itens: [
      ['Taça Vinho Tinto', 2900],
      ['Taça Vinho Branco', 2900],
      ['Taça Rosé', 2900],
      ['Taça Espumante Brut', 3300],
      ['Garrafa Malbec', 14900],
      ['Garrafa Sauvignon Blanc', 12900],
    ],
  },
  {
    categoria: 'Destilados',
    alcool: true,
    itens: [
      ['Dose Cachaça Envelhecida', 1900],
      ['Dose Whisky 12 anos', 4200],
      ['Dose Vodka Premium', 2600],
      ['Dose Gin', 2600],
      ['Dose Tequila', 3000],
    ],
  },
  {
    categoria: 'Refrigerantes',
    alcool: false,
    itens: [
      ['Refrigerante Cola', 700],
      ['Refrigerante Guaraná', 700],
      ['Refrigerante Limão', 700],
      ['Soda Italiana', 1400],
      ['Água Tônica', 900],
    ],
  },
  {
    categoria: 'Sucos',
    alcool: false,
    itens: [
      ['Suco de Laranja', 1200],
      ['Suco de Abacaxi com Hortelã', 1300],
      ['Suco Verde Detox', 1500],
      ['Limonada Suíça', 1100],
      ['Água de Coco', 900],
    ],
  },
  {
    categoria: 'Cafés e Águas',
    alcool: false,
    itens: [
      ['Água Mineral sem Gás', 600],
      ['Água Mineral com Gás', 700],
      ['Espresso', 700],
      ['Cappuccino', 1200],
      ['Chá Gelado', 900],
    ],
  },
  {
    categoria: 'Petiscos',
    alcool: false,
    itens: [
      ['Porção de Batata Frita', 3200],
      ['Isca de Frango', 3800],
      ['Bolinho de Bacalhau (6un)', 4200],
      ['Pastel de Queijo (3un)', 2400],
      ['Tábua de Frios', 6900],
      ['Azeitonas Marinadas', 1800],
    ],
  },
  {
    categoria: 'Pratos',
    alcool: false,
    itens: [
      ['Hambúrguer Artesanal', 4500],
      ['Sanduíche de Pernil', 3200],
      ['Salada Caesar', 3400],
      ['Risoto de Funghi', 5200],
      ['Moqueca de Peixe', 6800],
    ],
  },
  {
    categoria: 'Sobremesas',
    alcool: false,
    itens: [
      ['Petit Gâteau', 2600],
      ['Cheesecake de Frutas Vermelhas', 2400],
      ['Pudim de Leite', 1800],
      ['Sorvete Artesanal (2 bolas)', 2000],
      ['Brownie com Sorvete', 2800],
    ],
  },
];

export const CATALOGO_MOCK: ItemCatalogoTi9[] = GRUPOS.flatMap((g) =>
  g.itens.map(([nome, precoCentavos]) => ({
    nome,
    precoCentavos,
    categoria: g.categoria,
    bebidaAlcoolica: g.alcool,
  })),
).map(
  (it, i): ItemCatalogoTi9 => ({
    idTi9: `TI9-ITEM-${String(i + 1).padStart(4, '0')}`,
    nome: it.nome,
    precoCentavos: it.precoCentavos,
    codigoBarras: comDigitoEan(`789843${100001 + i}`), // corpo de 12 dígitos
    categoria: it.categoria,
    bebidaAlcoolica: it.bebidaAlcoolica,
  }),
);

// ─── Clientes + comandas ────────────────────────────────────────────────────
// 10 clientes com comanda aberta. Um deles é menor de idade (nascimento 2010),
// para exercitar a regra de restrição de idade.

type SeedCliente = { nome: string; base9: string; socio: string | null; nascimento: string };

const SEED_CLIENTES: SeedCliente[] = [
  { nome: 'Helena Costa', base9: '111444777', socio: 'QB-1024', nascimento: '1985-03-12' },
  { nome: 'Rafael Moreira', base9: '234567890', socio: 'QB-1180', nascimento: '1979-11-02' },
  { nome: 'Beatriz Almeida', base9: '390257412', socio: null, nascimento: '1992-07-21' },
  { nome: 'Carlos Tavares', base9: '528194736', socio: 'QB-0777', nascimento: '1968-01-30' },
  { nome: 'Juliana Prado', base9: '640182957', socio: 'QB-1432', nascimento: '1990-09-05' },
  { nome: 'Marina Figueiredo', base9: '715293846', socio: null, nascimento: '1973-12-18' },
  { nome: 'Pedro Henrique Lima', base9: '827364915', socio: 'QB-1555', nascimento: '2010-05-14' }, // menor
  { nome: 'Sofia Rezende', base9: '938271605', socio: 'QB-0912', nascimento: '1995-02-27' },
  { nome: 'André Vasconcelos', base9: '102938475', socio: null, nascimento: '1982-06-09' },
  { nome: 'Luiza Barbosa', base9: '564738291', socio: 'QB-1301', nascimento: '1988-10-23' },
];

export const CLIENTES_MOCK: ClienteTi9[] = SEED_CLIENTES.map(
  (c, i): ClienteTi9 => ({
    idTi9: `TI9-CLI-${String(i + 1).padStart(3, '0')}`,
    nomeCompleto: c.nome,
    cpf: gerarCpf(c.base9),
    numeroSocio: c.socio,
    dataNascimento: c.nascimento,
  }),
);

const COMANDAS_MOCK: ComandaTi9[] = CLIENTES_MOCK.map((c, i) => ({
  idTi9: `TI9-CMD-${String(i + 1).padStart(3, '0')}`,
  clienteIdTi9: c.idTi9,
  aberta: true,
}));

export function comandaDeCliente(clienteIdTi9: string): ComandaTi9 | null {
  return COMANDAS_MOCK.find((c) => c.clienteIdTi9 === clienteIdTi9 && c.aberta) ?? null;
}
