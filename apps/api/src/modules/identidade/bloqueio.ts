/** Bloqueado quando as falhas recentes (na janela) atingem o máximo. */
export function avaliarBloqueio(falhasRecentes: number, maxTentativas: number): boolean {
  return falhasRecentes >= maxTentativas;
}
