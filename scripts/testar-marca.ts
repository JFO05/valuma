/**
 * Testes da lógica pura do white-label (V9, RG-112 a RG-116). RLS, bucket e
 * telas são verificados no banco e no navegador.
 */
import {
  contrasteSobreBranco,
  corLegivel,
  LOGO_TAMANHO_MAXIMO_BYTES,
  logoPathValido,
  marcaPermitida,
  marcaSchema,
  validarLogo,
} from "../lib/marca/marca";

let falhas = 0;

function assert(condicao: boolean, mensagem: string) {
  if (condicao) {
    console.log(`OK   - ${mensagem}`);
  } else {
    falhas++;
    console.log(`FALHA - ${mensagem}`);
  }
}

console.log("=== Contrato com marca (RG-112) ===");
{
  assert(marcaPermitida("escritorio"), "contrato de escritório pode ter marca");
  assert(!marcaPermitida("empresa"), "contrato de empresa não pode ter marca");
  assert(!marcaPermitida(null), "sem contrato não há marca");
}

console.log("\n=== Cor legível (RG-115) ===");
{
  assert(Math.abs(contrasteSobreBranco("#000000") - 21) < 0.01, "preto sobre branco tem contraste 21:1");
  assert(Math.abs(contrasteSobreBranco("#ffffff") - 1) < 0.01, "branco sobre branco tem contraste 1:1");
  assert(corLegivel("#1c1917"), "grafite é legível");
  assert(corLegivel("#c2410c"), "laranja escuro é legível");
  assert(!corLegivel("#fde047"), "amarelo claro é rejeitado");
  assert(!corLegivel("#ffffff"), "branco é rejeitado");
  assert(corLegivel("#949494"), "cinza #949494 fica no limite de 3:1 e passa");
  assert(!corLegivel("#959595"), "cinza #959595 fica abaixo de 3:1 e é rejeitado");
  assert(!corLegivel("1c1917") && !corLegivel("#1c19"), "formato fora de #rrggbb é rejeitado");
}

console.log("\n=== Formulário da marca (RG-116) ===");
{
  const ok = marcaSchema.safeParse({ nome: " Escritório Silva ", cor: "#1C1917" });
  assert(ok.success && ok.data.nome === "Escritório Silva" && ok.data.cor === "#1c1917", "nome aparado e cor normalizada em minúsculas");
  assert(!marcaSchema.safeParse({ nome: "", cor: "#1c1917" }).success, "nome vazio é rejeitado");
  assert(!marcaSchema.safeParse({ nome: "x".repeat(81), cor: "#1c1917" }).success, "nome acima de 80 caracteres é rejeitado");
  const clara = marcaSchema.safeParse({ nome: "X", cor: "#fde047" });
  assert(!clara.success && (clara.error.issues[0]?.message ?? "").includes("clara"), "cor clara é rejeitada com explicação");
  assert(!marcaSchema.safeParse({ nome: "X", cor: "azul" }).success, "cor por nome é rejeitada");
}

console.log("\n=== Logo (RG-115) ===");
{
  assert(validarLogo({ type: "image/png", size: 200_000 }) === null, "PNG de 200 KB é aceito");
  assert(validarLogo({ type: "image/webp", size: LOGO_TAMANHO_MAXIMO_BYTES }) === null, "WEBP de exatamente 1 MB é aceito");
  assert(validarLogo({ type: "image/jpeg", size: LOGO_TAMANHO_MAXIMO_BYTES + 1 }) !== null, "logo acima de 1 MB é rejeitado");
  assert(validarLogo({ type: "image/svg+xml", size: 1000 }) !== null, "SVG é rejeitado");
  const contrato = "c098b017-e6f2-4a1b-86b3-f2e3efc7ed23";
  assert(logoPathValido(contrato, `${contrato}/abc-logo.png`), "logo dentro da pasta do contrato é válido");
  assert(!logoPathValido(contrato, "outro-contrato/logo.png"), "logo fora da pasta do contrato é rejeitado");
  assert(!logoPathValido(contrato, `${contrato}/../outro/logo.png`), "caminho com .. é rejeitado");
}

console.log(`\n=== Resultado: ${falhas === 0 ? "TODAS AS VERIFICAÇÕES PASSARAM" : `${falhas} VERIFICAÇÃO(ÕES) FALHOU/FALHARAM`} ===`);
process.exit(falhas === 0 ? 0 : 1);
