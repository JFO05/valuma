/**
 * RG-89: documento gerado antes da última alteração do intake fica marcado
 * como desatualizado — continua disponível, mas nunca parece refletir os
 * dados atuais (mesma filosofia de RG-46).
 */
export function documentoDesatualizado(
  dadosAtualizadosEmNaGeracao: string | null,
  maxIntakeAtualizadoEmAtual: string | null,
): boolean {
  if (!dadosAtualizadosEmNaGeracao || !maxIntakeAtualizadoEmAtual) return false;
  return new Date(maxIntakeAtualizadoEmAtual).getTime() > new Date(dadosAtualizadosEmNaGeracao).getTime();
}
