import { env } from '../../config/env';
import type { ClienteTi9 } from '../../adapters/ti9/tipos';

// Estratégia de verificação plugável. Padrão: CPF (já usado na busca) + data de
// nascimento. Para adicionar outro método (PIN, QR do sócio, foto), basta criar
// outra classe e registrá-la no factory abaixo.
export interface IdentityVerifier {
  readonly metodo: string;
  /** Campos que o totem deve coletar para a verificação. */
  readonly camposEsperados: string[];
  verificar(cliente: ClienteTi9, resposta: Record<string, string>): boolean;
}

class CpfDataNascimentoVerifier implements IdentityVerifier {
  readonly metodo = 'cpf_data_nascimento';
  readonly camposEsperados = ['dataNascimento'];

  verificar(cliente: ClienteTi9, resposta: Record<string, string>): boolean {
    // Compara a data de nascimento (ISO YYYY-MM-DD). O CPF já foi usado na busca.
    return (resposta.dataNascimento ?? '').trim() === cliente.dataNascimento;
  }
}

let instancia: IdentityVerifier | null = null;

export function getVerifier(): IdentityVerifier {
  if (!instancia) {
    // único método por ora; env.VERIFICADOR reserva o ponto de extensão.
    instancia = new CpfDataNascimentoVerifier();
    void env.VERIFICADOR;
  }
  return instancia;
}

export { CpfDataNascimentoVerifier };
