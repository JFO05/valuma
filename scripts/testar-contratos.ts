/**
 * Testes da lógica pura do acesso por contrato (V6, RG-92 a RG-99). As
 * permissões no banco (RLS) não são testadas aqui — ver a verificação de
 * docs/REGRAS_NEGOCIO_VALUMA_V6.md.
 */
import { formatarData, hojeEmSaoPaulo, situacaoContrato } from "../lib/contratos/vigencia";
import { mesDeReferencia, resumoUso } from "../lib/contratos/uso";
import { contratoSchema } from "../lib/contratos/schema";
import { propostaSchema } from "../lib/comercial/proposta";
import { precisaAceitarTermos } from "../lib/comercial/aceite";

let falhas = 0;

function assert(condicao: boolean, mensagem: string) {
  if (condicao) {
    console.log(`OK   - ${mensagem}`);
  } else {
    console.error(`FALHOU - ${mensagem}`);
    falhas++;
  }
}

const contrato = { status: "ativo" as const, inicio: "2026-12-01", fim: "2027-11-30" };

console.log("=== Situação do contrato (RG-93) ===");
{
  assert(situacaoContrato(contrato, "2026-12-01") === "vigente", "primeiro dia já é vigente");
  assert(situacaoContrato(contrato, "2027-11-30") === "vigente", "último dia ainda é vigente");
  assert(situacaoContrato(contrato, "2026-11-30") === "a_iniciar", "véspera do início ainda não começou");
  assert(situacaoContrato(contrato, "2027-12-01") === "vencido", "dia seguinte ao fim está vencido");
  assert(situacaoContrato({ ...contrato, status: "suspenso" }, "2027-01-15") === "suspenso", "suspenso dentro do período não é vigente");
  assert(situacaoContrato({ ...contrato, status: "encerrado" }, "2027-01-15") === "encerrado", "encerrado dentro do período não é vigente");
}

console.log("\n=== Datas no fuso de São Paulo ===");
{
  // 2026-12-01 01:00 UTC = 2026-11-30 22:00 em São Paulo (UTC-3).
  assert(hojeEmSaoPaulo(new Date("2026-12-01T01:00:00Z")) === "2026-11-30", "virada do dia segue São Paulo, não UTC");
  assert(hojeEmSaoPaulo(new Date("2026-12-01T12:00:00Z")) === "2026-12-01", "meio do dia");
  assert(mesDeReferencia(new Date("2027-01-01T02:00:00Z")) === "2026-12", "virada do mês segue São Paulo");
  assert(formatarData("2027-03-09") === "09/03/2027", "data exibida sem deslocar o dia");
}

console.log("\n=== Limite mensal de IA (RG-96) ===");
{
  const r = resumoUso(3, 10);
  assert(r.restante === 7 && !r.atingido && r.percentual === 30, "3 de 10: restam 7, 30%");
  assert(resumoUso(10, 10).atingido, "uso igual ao limite já está atingido");
  assert(resumoUso(12, 10).restante === 0 && resumoUso(12, 10).percentual === 100, "uso acima do limite não vira restante negativo");
  assert(resumoUso(0, 0).atingido && resumoUso(0, 0).percentual === 100, "limite zero bloqueia tudo");
}

console.log("\n=== Formulário de contrato (RG-97) ===");
{
  const valido = {
    clienteNome: "Escritório Contábil Exemplo",
    tipo: "escritorio",
    inicio: "2027-01-01",
    fim: "2027-12-31",
    status: "ativo",
    limiteIaMensal: 100,
    observacoes: "",
  };
  assert(contratoSchema.safeParse(valido).success, "contrato válido é aceito");
  assert(!contratoSchema.safeParse({ ...valido, fim: "2026-12-31" }).success, "fim antes do início é rejeitado");
  assert(contratoSchema.safeParse({ ...valido, fim: valido.inicio }).success, "contrato de um dia (fim = início) é aceito");
  assert(!contratoSchema.safeParse({ ...valido, limiteIaMensal: -1 }).success, "limite negativo é rejeitado");
  assert(!contratoSchema.safeParse({ ...valido, clienteNome: "   " }).success, "nome do cliente em branco é rejeitado");
  assert(!contratoSchema.safeParse({ ...valido, inicio: "01/01/2027" }).success, "data fora do formato é rejeitada");
}

console.log("\n=== Solicitação de proposta (RG-102) ===");
{
  const proposta = {
    nome: "Maria",
    empresa: "Exemplo Ltda",
    email: " Maria@Exemplo.com ",
    telefone: "",
    perfil: "empresa",
    mensagem: "",
    site: "",
  };
  const ok = propostaSchema.safeParse(proposta);
  assert(ok.success && ok.data.email === "maria@exemplo.com", "proposta válida, e-mail normalizado");
  assert(!propostaSchema.safeParse({ ...proposta, site: "http://spam" }).success, "campo-isca preenchido (robô) é rejeitado");
  assert(!propostaSchema.safeParse({ ...proposta, email: "sem-arroba" }).success, "e-mail inválido é rejeitado");
  assert(!propostaSchema.safeParse({ ...proposta, nome: "  " }).success, "nome em branco é rejeitado");
  assert(!propostaSchema.safeParse({ ...proposta, mensagem: "x".repeat(2001) }).success, "mensagem acima do limite é rejeitada");
}

console.log("\n=== Aceite dos termos (RG-101) ===");
{
  assert(precisaAceitarTermos(null, "2026-12-19"), "quem nunca aceitou precisa aceitar");
  assert(precisaAceitarTermos("2026-01-01", "2026-12-19"), "versão antiga aceita exige aceitar a nova");
  assert(!precisaAceitarTermos("2026-12-19", "2026-12-19"), "versão atual aceita libera o acesso");
}

console.log(`\n=== Resultado: ${falhas === 0 ? "TODAS AS VERIFICAÇÕES PASSARAM" : `${falhas} VERIFICAÇÃO(ÕES) FALHOU/FALHARAM`} ===`);
process.exit(falhas === 0 ? 0 : 1);
