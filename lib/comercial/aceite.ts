/** RG-101: precisa aceitar enquanto a versão aceita não for a versão atual (inclusive quando nunca aceitou). */
export function precisaAceitarTermos(versaoAceita: string | null | undefined, versaoAtual: string): boolean {
  return versaoAceita !== versaoAtual;
}
