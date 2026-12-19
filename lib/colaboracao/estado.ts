/**
 * RG-82: uma validação registrada antes do último recálculo do resultado
 * continua visível, mas sinalizada como feita sobre uma versão anterior —
 * nunca escondida nem apresentada como vigente.
 */
export function validacaoDesatualizada(
  validacaoAtualizadaEm: string,
  resultadoAtualizadoEm: string | null,
): boolean {
  if (!resultadoAtualizadoEm) return false;
  return new Date(validacaoAtualizadaEm).getTime() < new Date(resultadoAtualizadoEm).getTime();
}
