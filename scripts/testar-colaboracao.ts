/**
 * Testes da lógica pura do portal do contador/advogado (V4, RG-78 a RG-83).
 * A RLS (quem enxerga o quê no banco) não é testável aqui — ver o roteiro
 * manual em docs/REGRAS_NEGOCIO_VALUMA_V4.md.
 */
import { conviteSchema, normalizarEmail, validacaoSchema } from "../lib/colaboracao/schema";
import { validacaoDesatualizada } from "../lib/colaboracao/estado";

let falhas = 0;

function assert(condicao: boolean, mensagem: string) {
  if (condicao) {
    console.log(`OK   - ${mensagem}`);
  } else {
    console.error(`FALHOU - ${mensagem}`);
    falhas++;
  }
}

console.log("=== Convite (RG-78) ===");
{
  assert(normalizarEmail("  Contador@Escritorio.COM ") === "contador@escritorio.com", "e-mail normalizado (trim + minúsculas)");

  const ok = conviteSchema.safeParse({ email: " Fulano@Exemplo.com ", papel: "contador" });
  assert(ok.success && ok.data.email === "fulano@exemplo.com", "convite válido normaliza o e-mail");

  assert(!conviteSchema.safeParse({ email: "nao-e-email", papel: "contador" }).success, "e-mail inválido é rejeitado");
  assert(!conviteSchema.safeParse({ email: "a@b.com", papel: "auditor" }).success, "papel fora da lista é rejeitado");
}

console.log("\n=== Validação (RG-81) ===");
{
  assert(
    validacaoSchema.safeParse({ status: "validado", comentario: "", registroProfissional: "" }).success,
    "validado sem comentário é aceito",
  );
  assert(
    !validacaoSchema.safeParse({ status: "com_ressalvas", comentario: "   ", registroProfissional: "" }).success,
    "com ressalvas exige comentário (espaços não contam)",
  );
  assert(
    !validacaoSchema.safeParse({ status: "nao_validado", comentario: "", registroProfissional: "" }).success,
    "não validado exige comentário",
  );
  assert(
    validacaoSchema.safeParse({ status: "nao_validado", comentario: "DRE sem notas explicativas", registroProfissional: "CRC 123" }).success,
    "não validado com comentário é aceito",
  );
}

console.log("\n=== Validação desatualizada (RG-82) ===");
{
  assert(
    validacaoDesatualizada("2026-12-01T10:00:00Z", "2026-12-02T10:00:00Z"),
    "validação anterior ao último recálculo é desatualizada",
  );
  assert(
    !validacaoDesatualizada("2026-12-03T10:00:00Z", "2026-12-02T10:00:00Z"),
    "validação posterior ao resultado é vigente",
  );
  assert(!validacaoDesatualizada("2026-12-03T10:00:00Z", null), "sem resultado gerado, nada a comparar");
}

console.log(`\n=== Resultado: ${falhas === 0 ? "TODAS AS VERIFICAÇÕES PASSARAM" : `${falhas} VERIFICAÇÃO(ÕES) FALHOU/FALHARAM`} ===`);
process.exit(falhas === 0 ? 0 : 1);
