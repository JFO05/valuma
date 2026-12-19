/**
 * Testes da lógica pura dos documentos automáticos (V5, RG-84 a RG-91).
 * A geração por IA e a RLS não são testadas aqui (chamada paga / banco).
 */
import { montarNda } from "../lib/documentos/nda";
import { identificadoresVazados } from "../lib/documentos/anonimizacao";
import { destaquesFinanceirosTeaser, faixaMargem, faixaReceita } from "../lib/documentos/faixas";
import { documentoDesatualizado } from "../lib/documentos/estado";
import { SECOES_POR_TIPO, TIPOS_DOCUMENTO } from "../lib/documentos/tipos";
import { perfilDefaultValues } from "../lib/intake/schema-perfil";
import { criarDreAnoVazio } from "../lib/intake/schema-financeiro";

let falhas = 0;

function assert(condicao: boolean, mensagem: string) {
  if (condicao) {
    console.log(`OK   - ${mensagem}`);
  } else {
    console.error(`FALHOU - ${mensagem}`);
    falhas++;
  }
}

const perfil = {
  ...perfilDefaultValues,
  razaoSocial: "Sorveteria Delícia Gelada Ltda",
  nomeFantasia: "Gelato Sul",
  cnpj: "12.345.678/0001-90",
  cidade: "Joinville",
  uf: "SC" as const,
};

console.log("=== NDA por template (RG-85) ===");
{
  const nda = montarNda(perfil);
  const texto = nda.map((s) => s.conteudo).join("\n");
  assert(nda.length === SECOES_POR_TIPO.nda.length, "NDA tem exatamente as seções definidas");
  assert(
    nda.every((s, i) => s.chave === SECOES_POR_TIPO.nda[i].chave),
    "seções do NDA na mesma ordem das definições",
  );
  assert(texto.includes("Sorveteria Delícia Gelada Ltda"), "razão social preenchida");
  assert(texto.includes("12.345.678/0001-90"), "CNPJ preenchido");
  assert(texto.includes("Joinville/SC"), "sede e foro preenchidos");

  const ndaVazio = montarNda({ ...perfilDefaultValues });
  const textoVazio = ndaVazio.map((s) => s.conteudo).join("\n");
  assert(textoVazio.includes("DIVULGADORA: [preencher]"), "razão social ausente vira [preencher], nunca inventada");
  assert(!textoVazio.includes("undefined"), "nenhum 'undefined' no texto");
}

console.log("\n=== Anonimato do Teaser (RG-86) ===");
{
  assert(identificadoresVazados("Empresa do setor de alimentação no Sul do país.", perfil).length === 0, "texto anônimo passa");
  assert(identificadoresVazados("A SORVETERIA DELICIA GELADA atua há 10 anos.", perfil).includes("razão social"), "núcleo da razão social sem acento/caixa é detectado");
  assert(identificadoresVazados("Conhecida como Gelato Sul na região.", perfil).includes("nome fantasia"), "nome fantasia detectado");
  assert(identificadoresVazados("CNPJ 12345678000190.", perfil).includes("CNPJ"), "CNPJ sem máscara detectado");
  assert(identificadoresVazados("CNPJ 12.345.678/0001-90.", perfil).includes("CNPJ"), "CNPJ com máscara detectado");
  assert(identificadoresVazados("Sediada em Joinville.", perfil).includes("cidade"), "cidade detectada");
  assert(identificadoresVazados("Gelatos premium para o sul do Brasil.", perfil).length === 0, "palavra parecida mas diferente não é falso positivo");
}

console.log("\n=== Faixas financeiras do Teaser (RG-86) ===");
{
  assert(faixaReceita(250_000) === "até R$ 360 mil", "receita pequena na primeira faixa");
  assert(faixaReceita(2_500_000) === "entre R$ 1 milhão e R$ 4,8 milhões", "receita média na faixa correta");
  assert(faixaReceita(250_000_000) === "acima de R$ 100 milhões", "receita grande na última faixa");
  assert(faixaMargem(0.17) === "entre 15% e 20%", "margem arredondada em degraus de 5 p.p.");
  assert(faixaMargem(-0.05) === "negativa", "margem negativa");

  const d = destaquesFinanceirosTeaser([
    { ...criarDreAnoVazio(2024), receitaBruta: 2_000_000, ebitda: 300_000 },
    { ...criarDreAnoVazio(2025), receitaBruta: 2_500_000, ebitda: 450_000 },
  ]);
  assert(d.anoBase === 2025 && d.anosComDados === 2, "usa o último ano com dados");
  assert(d.faixaMargemEbitda === "entre 15% e 20%", "margem EBITDA = 450 mil / 2,5 milhões = 18%");

  const semEbitda = destaquesFinanceirosTeaser([{ ...criarDreAnoVazio(2025), receitaBruta: 1_000_000 }]);
  assert(semEbitda.faixaMargemEbitda === null, "EBITDA não informado não vira margem fabricada");

  const vazio = destaquesFinanceirosTeaser([criarDreAnoVazio(2025)]);
  assert(vazio.anoBase === null && vazio.faixaReceita === null, "DRE sem dados não gera faixa");
}

console.log("\n=== Documento desatualizado (RG-89) ===");
{
  assert(documentoDesatualizado("2026-12-01T10:00:00Z", "2026-12-02T10:00:00Z"), "intake alterado depois da geração");
  assert(!documentoDesatualizado("2026-12-03T10:00:00Z", "2026-12-02T10:00:00Z"), "intake anterior à geração");
  assert(!documentoDesatualizado(null, "2026-12-02T10:00:00Z"), "sem referência de geração, nada a comparar");
}

console.log("\n=== Estrutura dos documentos (RG-84) ===");
{
  for (const tipo of TIPOS_DOCUMENTO) {
    const chaves = SECOES_POR_TIPO[tipo].map((s) => s.chave);
    assert(new Set(chaves).size === chaves.length, `${tipo}: chaves de seção únicas`);
  }
  assert(
    SECOES_POR_TIPO.teaser.some((s) => s.tipo === "dados_teaser") &&
      SECOES_POR_TIPO.im.some((s) => s.tipo === "dados_financeiros") &&
      SECOES_POR_TIPO.im.some((s) => s.tipo === "dados_valuation"),
    "números do Teaser e do IM ficam em seções de dados, renderizadas pelo código",
  );
}

console.log(`\n=== Resultado: ${falhas === 0 ? "TODAS AS VERIFICAÇÕES PASSARAM" : `${falhas} VERIFICAÇÃO(ÕES) FALHOU/FALHARAM`} ===`);
process.exit(falhas === 0 ? 0 : 1);
