// Modelo interno na fronteira do Ti9. É o NOSSO formato — o mapeamento do
// formato real do Ti9 vive isolado dentro de cada adapter. Estes tipos são
// backend-only (contêm PII como CPF/data de nascimento); nunca vão para o front.

export interface ItemCatalogoTi9 {
  idTi9: string;
  nome: string;
  precoCentavos: number; // inteiro
  codigoBarras: string; // EAN-13/EAN-8
  categoria: string;
  // Dica do Ti9 (pode não vir). A verdade editável fica na flag local do catálogo.
  bebidaAlcoolica: boolean;
}

export interface ClienteTi9 {
  idTi9: string;
  nomeCompleto: string;
  cpf: string; // só dígitos
  numeroSocio: string | null;
  dataNascimento: string; // ISO 'YYYY-MM-DD'
}

export interface ComandaTi9 {
  idTi9: string;
  clienteIdTi9: string;
  aberta: boolean;
}

export interface LinhaConsumo {
  produtoIdTi9: string;
  quantidade: number;
  precoCentavos: number;
}

export interface ResultadoLancamento {
  status: 'confirmado' | 'duplicado';
  comprovanteTi9?: string;
}
