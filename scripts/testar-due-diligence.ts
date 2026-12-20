/**
 * Testes da lógica pura da due diligence (V8, RG-104 a RG-111). A RLS e a
 * leitura de documentos pela IA não são testadas aqui (banco / chamada paga).
 */
import type { DadosProcesso } from "../lib/valuation/types";
import { ITENS_DD, itensAplicaveis } from "../lib/due-diligence/itens";
import { calcularProgressoDd } from "../lib/due-diligence/progresso";
import { pontosDeAtencao } from "../lib/due-diligence/pontos-atencao";
import { itemDdSchema, revisaoDdSchema } from "../lib/due-diligence/schema";
import { motorDefaultValues } from "../lib/intake/schema-motor";
import { perfilDefaultValues } from "../lib/intake/schema-perfil";
import { criarDreAnoVazio, financeiroDefaultValues } from "../lib/intake/schema-financeiro";
import { operacaoDefaultValues } from "../lib/intake/schema-operacao";
import { mercadoDefaultValues } from "../lib/intake/schema-mercado";
import { CATEGORIAS_DOCUMENTO } from "../lib/intake/schema-documentos";

let falhas = 0;

function assert(condicao: boolean, mensagem: string) {
  if (condicao) {
    console.log(`OK   - ${mensagem}`);
  } else {
    console.error(`FALHOU - ${mensagem}`);
    falhas++;
  }
}

/** Empresa "saudável": nenhum ponto de atenção de dados deve disparar. */
function processoBase(): DadosProcesso {
  return {
    processoId: "teste-dd",
    motor: { ...motorDefaultValues },
    perfil: { ...perfilDefaultValues, razaoSocial: "Empresa Teste Ltda", setor: "comercio_varejo", numeroFuncionarios: 12 },
    financeiro: {
      ...financeiroDefaultValues,
      dre: [
        { ...criarDreAnoVazio(2023), receitaBruta: 1_000_000, ebitda: 150_000 },
        { ...criarDreAnoVazio(2024), receitaBruta: 1_100_000, ebitda: 170_000 },
        { ...criarDreAnoVazio(2025), receitaBruta: 1_200_000, ebitda: 200_000 },
      ],
      balanco: { ...financeiroDefaultValues.balanco, patrimonioLiquido: 500_000 },
      caixaEquivalentes: 50_000,
      possuiDividas: "sim",
      dividas: [{ credor: "Banco", valor: 300_000, taxaJurosAnual: 12, vencimento: "2027-12" }],
    },
    operacao: { ...operacaoDefaultValues, numeroFuncionariosTotal: 12, concentracaoTop3Clientes: 30 },
    mercado: { ...mercadoDefaultValues },
    documentos: {
      arquivos: CATEGORIAS_DOCUMENTO.map((categoria) => ({
        nome: `${categoria}.pdf`,
        path: `p/${categoria}.pdf`,
        tamanho: 1000,
        tipo: "application/pdf",
        enviadoEm: "2026-12-01T00:00:00Z",
        categoria,
      })),
    },
  };
}

/** Todos os itens críticos aplicáveis entregues — isola as regras sobre os dados. */
function estadoComCriticosEntregues(dados: DadosProcesso) {
  return Object.fromEntries(
    itensAplicaveis(dados).filter((i) => i.critico).map((i) => [i.id, "entregue" as const]),
  );
}

function ids(dados: DadosProcesso, estado = estadoComCriticosEntregues(dados)) {
  return pontosDeAtencao(dados, estado).map((p) => p.id);
}

console.log("=== Checklist de DD (RG-104) ===");
{
  const idsItens = ITENS_DD.map((i) => i.id);
  assert(new Set(idsItens).size === idsItens.length, "ids dos itens são únicos");
  assert(ITENS_DD.length >= 40, `template tem ${ITENS_DD.length} itens`);

  const base = processoBase();
  assert(itensAplicaveis(base).some((i) => i.id === "fin_endividamento"), "com dívidas, o item de endividamento se aplica");

  const semDivida = { ...base, financeiro: { ...base.financeiro, possuiDividas: "nao" as const, dividas: [] } };
  assert(!itensAplicaveis(semDivida).some((i) => i.id === "fin_endividamento"), "sem dívidas, o item de endividamento some");

  const semFuncionarios = {
    ...base,
    perfil: { ...base.perfil, numeroFuncionarios: 0 },
    operacao: { ...base.operacao, numeroFuncionariosTotal: 0 },
  };
  assert(!itensAplicaveis(semFuncionarios).some((i) => i.id === "trab_folha"), "sem funcionários, a folha de pagamento some");
  assert(itensAplicaveis(semFuncionarios).some((i) => i.id === "trab_cndt"), "a CNDT continua valendo mesmo sem funcionários");
}

console.log("\n=== Progresso (RG-105) ===");
{
  const itens = itensAplicaveis(processoBase());
  const vazio = calcularProgressoDd(itens, {});
  assert(vazio.concluidos === 0 && vazio.percentual === 0, "nada marcado = 0%");

  const tudo = calcularProgressoDd(itens, Object.fromEntries(itens.map((i) => [i.id, "nao_se_aplica" as const])));
  assert(tudo.percentual === 100, "\"não se aplica\" conta como concluído");

  const umEntregue = calcularProgressoDd(itens, { soc_contrato_social: "entregue" });
  const societario = umEntregue.porArea.find((a) => a.area === "societario")!;
  assert(societario.concluidos === 1 && umEntregue.concluidos === 1, "progresso por área acompanha o geral");
  assert(umEntregue.porArea.every((a) => a.total > 0), "áreas sem itens aplicáveis não aparecem");
}

console.log("\n=== Pontos de atenção (RG-106) ===");
{
  const base = processoBase();
  assert(ids(base).length === 0, "empresa sem problemas e com críticos entregues não gera pontos");

  const concentrada = { ...base, operacao: { ...base.operacao, concentracaoTop3Clientes: 75 } };
  const ponto = pontosDeAtencao(concentrada, estadoComCriticosEntregues(concentrada)).find((p) => p.id === "concentracao_top3");
  assert(ponto?.severidade === "alta", "top 3 acima de 70% é severidade alta");
  assert(
    pontosDeAtencao({ ...base, operacao: { ...base.operacao, concentracaoTop3Clientes: 60 } }, estadoComCriticosEntregues(base))
      .find((p) => p.id === "concentracao_top3")?.severidade === "media",
    "top 3 entre 50% e 70% é severidade média",
  );

  const clienteUnico = { ...base, operacao: { ...base.operacao, clientesPrincipais: [{ nome: "X", percentualReceita: 40 }] } };
  assert(ids(clienteUnico).includes("cliente_unico"), "cliente com mais de 30% da receita");

  const fornecedor = {
    ...base,
    operacao: { ...base.operacao, fornecedoresPrincipais: [{ nome: "F", tipoInsumo: "matéria-prima", nivelDependencia: "alta" as const }] },
  };
  assert(ids(fornecedor).includes("fornecedor_critico"), "fornecedor com dependência alta");

  const alavancada = { ...base, financeiro: { ...base.financeiro, dividas: [{ credor: "Banco", valor: 700_000, taxaJurosAnual: 12, vencimento: "2027-12" }] } };
  assert(ids(alavancada).includes("alavancagem"), "dívida de 3,5x o EBITDA");
  assert(!ids(base).includes("alavancagem"), "dívida de 1,5x o EBITDA não dispara");

  const ebitdaNegativo = {
    ...base,
    financeiro: { ...base.financeiro, dre: base.financeiro.dre.map((a) => (a.ano === 2025 ? { ...a, ebitda: -10_000 } : a)) },
  };
  const idsNegativo = ids(ebitdaNegativo);
  assert(idsNegativo.includes("ebitda_negativo"), "EBITDA negativo no último ano");
  assert(!idsNegativo.includes("alavancagem"), "com EBITDA negativo, a razão dívida/EBITDA não é calculada");

  const plNegativo = { ...base, financeiro: { ...base.financeiro, balanco: { ...base.financeiro.balanco, patrimonioLiquido: -50_000 } } };
  assert(ids(plNegativo).includes("pl_negativo"), "patrimônio líquido negativo");

  const plNaoInformado = { ...base, financeiro: { ...base.financeiro, balanco: { ...base.financeiro.balanco, patrimonioLiquido: undefined } } };
  assert(!ids(plNaoInformado).includes("pl_negativo"), "PL não informado não vira ponto de atenção");

  const queda = {
    ...base,
    financeiro: { ...base.financeiro, dre: base.financeiro.dre.map((a) => (a.ano === 2025 ? { ...a, receitaBruta: 800_000 } : a)) },
  };
  assert(ids(queda).includes("queda_receita"), "queda de 27% na receita");

  const historicoCurto = { ...base, financeiro: { ...base.financeiro, dre: base.financeiro.dre.slice(-1) } };
  assert(ids(historicoCurto).includes("historico_curto"), "menos de 3 anos de DRE");

  const semDocumentos = { ...base, documentos: { arquivos: [] } };
  const docs = pontosDeAtencao(semDocumentos, estadoComCriticosEntregues(semDocumentos)).find((p) => p.id === "documentos_faltando");
  assert(docs?.severidade === "media", "6 categorias sem arquivo é severidade média");

  const criticosPendentes = ids(base, {});
  assert(criticosPendentes.includes("dd_soc_contrato_social"), "item crítico pendente vira ponto de atenção");
  assert(!criticosPendentes.includes("dd_soc_atas"), "item não crítico pendente não vira ponto de atenção");

  const ordenados = pontosDeAtencao({ ...concentrada, documentos: { arquivos: [] } }, {});
  const ordem = { alta: 0, media: 1, baixa: 2 } as const;
  assert(
    ordenados.every((p, i) => i === 0 || ordem[ordenados[i - 1].severidade] <= ordem[p.severidade]),
    "pontos ordenados por severidade (alta primeiro)",
  );
}

console.log("\n=== Formulários (RG-105/RG-107) ===");
{
  assert(itemDdSchema.safeParse({ status: "entregue", observacao: "", responsavel: "Ana" }).success, "atualização de item válida");
  assert(!itemDdSchema.safeParse({ status: "aprovado", observacao: "", responsavel: "" }).success, "status desconhecido é rejeitado");
  assert(revisaoDdSchema.safeParse({ status: "revisado", comentario: "" }).success, "revisado sem comentário é aceito");
  assert(!revisaoDdSchema.safeParse({ status: "com_ressalva", comentario: "  " }).success, "ressalva sem comentário é rejeitada");
}

console.log(`\n=== Resultado: ${falhas === 0 ? "TODAS AS VERIFICAÇÕES PASSARAM" : `${falhas} VERIFICAÇÃO(ÕES) FALHOU/FALHARAM`} ===`);
process.exit(falhas === 0 ? 0 : 1);
