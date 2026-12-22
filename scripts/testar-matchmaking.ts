/**
 * Testes da lógica pura do matchmaking (V10, RG-117 a RG-123). RLS, trigger
 * do histórico e telas são verificados no banco e no navegador.
 */
import {
  calcularCompatibilidade,
  CRITERIOS_MATCH,
  descreverPreferencias,
  empresaParaMatch,
  ordenarCompradores,
  PESOS_MATCH,
  receitaMaisRecente,
  situacaoNaFaixa,
  sugerido,
  type EmpresaMatch,
  type PerfilComprador,
} from "../lib/matchmaking/score";
import { compradorSchema, oportunidadeSchema, preferenciaVendaSchema } from "../lib/matchmaking/schema";
import { REGIAO_POR_UF, regiaoDaUf } from "../lib/matchmaking/regioes";
import { UF_OPTIONS } from "../lib/intake/schema-perfil";

let falhas = 0;

function assert(condicao: boolean, mensagem: string) {
  if (condicao) {
    console.log(`OK   - ${mensagem}`);
  } else {
    falhas++;
    console.log(`FALHA - ${mensagem}`);
  }
}

const EMPRESA: EmpresaMatch = {
  setor: "tecnologia_software",
  porte: "pequena",
  uf: "SP",
  receita: 5_000_000,
  valor: 10_000_000,
  operacoesAceitas: ["total"],
};

const SEM_RESTRICAO: PerfilComprador = {
  setores: [],
  ufs: [],
  portes: [],
  operacoes: [],
  receitaMin: null,
  receitaMax: null,
  valorMin: null,
  valorMax: null,
};

const comprador = (p: Partial<PerfilComprador>): PerfilComprador => ({ ...SEM_RESTRICAO, ...p });
const situacao = (empresa: EmpresaMatch, c: PerfilComprador, criterio: string) =>
  calcularCompatibilidade(empresa, c).criterios.find((x) => x.criterio === criterio)?.situacao;

console.log("=== Pesos (RG-118) ===");
{
  const soma = CRITERIOS_MATCH.reduce((s, c) => s + PESOS_MATCH[c], 0);
  assert(soma === 100, "os pesos somam 100");
  assert(PESOS_MATCH.setor > PESOS_MATCH.valor && PESOS_MATCH.valor > PESOS_MATCH.porte, "setor pesa mais que valor, que pesa mais que porte");
}

console.log("\n=== Sem restrição ===");
{
  const r = calcularCompatibilidade(EMPRESA, SEM_RESTRICAO);
  assert(r.nota === 100, "comprador sem nenhuma restrição tem nota 100");
  assert(r.criterios.every((c) => c.situacao === "sem_restricao"), "todos os critérios ficam 'sem restrição'");
  assert(r.avaliados === 6 && r.total === 6, "6 de 6 critérios avaliados");
  assert(descreverPreferencias(SEM_RESTRICAO).length === 0, "resumo vazio para comprador sem restrição");
}

console.log("\n=== Setor ===");
{
  assert(situacao(EMPRESA, comprador({ setores: ["tecnologia_software"] }), "setor") === "compativel", "mesmo setor é compatível");
  assert(situacao(EMPRESA, comprador({ setores: ["educacao"] }), "setor") === "incompativel", "outro setor é incompatível");
  assert(
    situacao({ ...EMPRESA, setor: null }, comprador({ setores: ["educacao"] }), "setor") === "nao_avaliado",
    "setor fora da lista do app não é avaliado",
  );
  const r = calcularCompatibilidade(EMPRESA, comprador({ setores: ["educacao"] }));
  assert(r.nota === 70, "setor incompatível tira os 30 pontos (nota 70)");
  assert(r.incompativelEmCriterioChave, "setor incompatível marca incompatibilidade em critério-chave");
  assert(!sugerido(r), "incompatível em setor não aparece nas sugestões, mesmo com nota 70");
}

console.log("\n=== Faixas de valor e receita ===");
{
  assert(situacaoNaFaixa(10, 5, 15) === "compativel", "dentro da faixa é compatível");
  assert(situacaoNaFaixa(5, 5, 15) === "compativel", "no limite mínimo é compatível");
  assert(situacaoNaFaixa(4, 5, 15) === "parcial", "20% abaixo do mínimo é parcial");
  assert(situacaoNaFaixa(3.9, 5, 15) === "incompativel", "mais de 20% abaixo do mínimo é incompatível");
  assert(situacaoNaFaixa(18, 5, 15) === "parcial", "20% acima do máximo é parcial");
  assert(situacaoNaFaixa(18.1, 5, 15) === "incompativel", "mais de 20% acima do máximo é incompatível");
  assert(situacaoNaFaixa(1_000, 5, null) === "compativel", "faixa só com mínimo aceita valores altos");
  assert(situacaoNaFaixa(1, null, 15) === "compativel", "faixa só com máximo aceita valores baixos");

  const parcial = calcularCompatibilidade(EMPRESA, comprador({ valorMin: 11_000_000 }));
  assert(parcial.nota === 88, "valor parcial vale meio ponto (25 → 12,5; nota 88)");
  assert(!parcial.incompativelEmCriterioChave, "valor parcial não é incompatibilidade de critério-chave");

  const fora = calcularCompatibilidade(EMPRESA, comprador({ valorMax: 5_000_000 }));
  assert(fora.incompativelEmCriterioChave, "valor muito acima do máximo é incompatibilidade de critério-chave");

  assert(
    situacao({ ...EMPRESA, valor: null }, comprador({ valorMin: 1 }), "valor") === "nao_avaliado",
    "sem resultado de valuation o valor não é avaliado",
  );
  assert(
    situacao({ ...EMPRESA, receita: null }, comprador({ receitaMin: 1 }), "receita") === "nao_avaliado",
    "sem receita na DRE a receita não é avaliada",
  );
}

console.log("\n=== Critério não avaliado sai da conta ===");
{
  const empresa = { ...EMPRESA, valor: null, receita: null };
  const r = calcularCompatibilidade(empresa, comprador({ valorMin: 1, receitaMin: 1, setores: ["educacao"] }));
  assert(r.avaliados === 4, "4 de 6 critérios avaliados");
  // Possíveis: setor 30 + região 15 + porte 10 + operação 5 = 60; obtidos 30.
  assert(r.nota === 50, "nota normalizada sobre os critérios avaliados (30 de 60 = 50)");

  const vazio = calcularCompatibilidade(
    { setor: null, porte: null, uf: null, receita: null, valor: null, operacoesAceitas: [] },
    comprador({ setores: ["educacao"], ufs: ["SP"], portes: ["micro"], operacoes: ["total"], valorMin: 1, receitaMin: 1 }),
  );
  assert(vazio.nota === null && vazio.avaliados === 0, "sem nenhum critério avaliável a nota fica vazia");
  assert(!sugerido(vazio), "sem nota não aparece nas sugestões");
}

console.log("\n=== Região ===");
{
  assert(situacao(EMPRESA, comprador({ ufs: ["SP", "RJ"] }), "regiao") === "compativel", "mesma UF é compatível");
  assert(situacao(EMPRESA, comprador({ ufs: ["MG"] }), "regiao") === "parcial", "outra UF da mesma região é parcial");
  assert(situacao(EMPRESA, comprador({ ufs: ["RS"] }), "regiao") === "incompativel", "outra região é incompatível");
  assert(UF_OPTIONS.every((uf) => REGIAO_POR_UF[uf]), "todas as UFs têm região");
  assert(regiaoDaUf("sp") === "Sudeste" && regiaoDaUf(null) === null, "regiaoDaUf aceita minúsculas e vazio");
}

console.log("\n=== Porte e operação ===");
{
  assert(situacao(EMPRESA, comprador({ portes: ["pequena", "media"] }), "porte") === "compativel", "porte na lista é compatível");
  assert(situacao(EMPRESA, comprador({ portes: ["media"] }), "porte") === "incompativel", "porte fora da lista é incompatível");
  assert(situacao(EMPRESA, comprador({ operacoes: ["total", "majoritaria"] }), "operacao") === "compativel", "operação em comum é compatível");
  assert(situacao(EMPRESA, comprador({ operacoes: ["minoritaria"] }), "operacao") === "incompativel", "sem operação em comum é incompatível");
  assert(
    situacao({ ...EMPRESA, operacoesAceitas: [] }, comprador({ operacoes: ["minoritaria"] }), "operacao") === "nao_avaliado",
    "vendedor sem preferência definida: operação não avaliada",
  );
}

console.log("\n=== Ordenação ===");
{
  const itens = [
    { nome: "B", compatibilidade: calcularCompatibilidade(EMPRESA, comprador({ portes: ["media"] })) }, // 90
    { nome: "Setor errado", compatibilidade: calcularCompatibilidade(EMPRESA, comprador({ setores: ["educacao"] })) }, // 70, chave
    { nome: "A", compatibilidade: calcularCompatibilidade(EMPRESA, SEM_RESTRICAO) }, // 100
    { nome: "C", compatibilidade: calcularCompatibilidade(EMPRESA, comprador({ ufs: ["RS"], portes: ["media"] })) }, // 75
  ];
  const ordem = ordenarCompradores(itens).map((i) => i.nome);
  assert(ordem.join(",") === "A,B,C,Setor errado", `ordem por nota com incompatível em setor por último (${ordem.join(",")})`);
  assert(itens[0].nome === "B", "ordenarCompradores não altera a lista original");
}

console.log("\n=== Lado da empresa ===");
{
  const dre = [
    { ano: 2023, receitaBruta: 3_000_000, ebitda: 300_000 },
    { ano: 2025, receitaBruta: 0, ebitda: undefined },
    { ano: 2024, receitaBruta: 4_000_000, ebitda: 400_000 },
  ] as unknown as Parameters<typeof receitaMaisRecente>[0];
  assert(receitaMaisRecente(dre) === 4_000_000, "receita do ano mais recente com dados (ignora ano vazio)");
  assert(receitaMaisRecente([]) === null, "sem DRE a receita é nula");

  const empresa = empresaParaMatch(
    { perfil: { setor: "Padaria artesanal", porte: "micro", uf: "BA" }, financeiro: { dre } },
    null,
    [],
  );
  assert(empresa.setor === null, "setor em texto livre não é reconhecido");
  assert(empresa.porte === "micro" && empresa.uf === "BA", "porte e UF válidos são mantidos");
  assert(empresa.valor === null, "sem resultado o valor fica nulo");
  assert(empresaParaMatch({ perfil: { setor: "educacao", porte: "x", uf: "ZZ" }, financeiro: { dre: [] } }, 0, []).valor === null, "valuation zero não conta como valor");
}

console.log("\n=== Formulários ===");
{
  const base = {
    nome: "Fundo Exemplo",
    tipo: "financeiro",
    contatoNome: "",
    contatoEmail: "",
    contatoTelefone: "",
    setores: ["tecnologia_software"],
    ufs: [],
    portes: [],
    operacoes: ["majoritaria"],
    receitaMin: "",
    receitaMax: "",
    valorMin: "1000000",
    valorMax: "20000000",
    observacoes: "",
  };
  const ok = compradorSchema.safeParse(base);
  assert(ok.success, "comprador válido é aceito");
  assert(ok.success && ok.data.valorMin === 1_000_000 && ok.data.receitaMin === null, "valores em texto viram número; vazio vira nulo");
  assert(!compradorSchema.safeParse({ ...base, valorMin: "30000000" }).success, "valor mínimo maior que o máximo é rejeitado");
  assert(!compradorSchema.safeParse({ ...base, receitaMin: "10", receitaMax: "5" }).success, "receita mínima maior que a máxima é rejeitada");
  assert(!compradorSchema.safeParse({ ...base, nome: "  " }).success, "nome vazio é rejeitado");
  assert(!compradorSchema.safeParse({ ...base, setores: ["inexistente"] }).success, "setor fora da lista é rejeitado");
  assert(!compradorSchema.safeParse({ ...base, contatoEmail: "não-é-email" }).success, "e-mail inválido é rejeitado");
  assert(!compradorSchema.safeParse({ ...base, valorMin: "-1" }).success, "valor negativo é rejeitado");

  assert(preferenciaVendaSchema.safeParse({ operacoesAceitas: [] }).success, "preferência vazia é aceita");
  assert(!preferenciaVendaSchema.safeParse({ operacoesAceitas: ["parcial"] }).success, "operação desconhecida é rejeitada");

  assert(oportunidadeSchema.safeParse({ etapa: "nda_assinado", motivoDescarte: "", anotacoes: "" }).success, "mudar de etapa sem motivo é aceito");
  assert(!oportunidadeSchema.safeParse({ etapa: "descartado", motivoDescarte: " ", anotacoes: "" }).success, "descartar sem motivo é rejeitado");
  assert(oportunidadeSchema.safeParse({ etapa: "descartado", motivoDescarte: "Sem interesse no setor", anotacoes: "" }).success, "descartar com motivo é aceito");
}

console.log(`\n=== Resultado: ${falhas === 0 ? "TODAS AS VERIFICAÇÕES PASSARAM" : `${falhas} VERIFICAÇÃO(ÕES) FALHOU/FALHARAM`} ===`);
process.exit(falhas === 0 ? 0 : 1);
