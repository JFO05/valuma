import { anosDreComDados, informadoExplicitamente, type DadosProcesso } from "@/lib/valuation/types";
import { CATEGORIAS_DOCUMENTO, CATEGORIA_DOCUMENTO_LABELS } from "@/lib/intake/schema-documentos";
import type { FaseIntake } from "@/lib/intake/fases";
import { formatBRL } from "@/lib/format";
import { itensAplicaveis, type AreaDd } from "@/lib/due-diligence/itens";
import { statusDoItem, type EstadoDd } from "@/lib/due-diligence/progresso";

/**
 * Pontos de atenção de due diligence (RG-106): regras determinísticas sobre
 * os dados informados e o estado do checklist — sem IA, sem custo por uso.
 * Os números citados vêm sempre dos dados do processo. Módulo puro.
 */
export type SeveridadePonto = "alta" | "media" | "baixa";

export const SEVERIDADE_LABELS: Record<SeveridadePonto, string> = {
  alta: "Alta",
  media: "Média",
  baixa: "Baixa",
};

export type OndeCorrigir = { tipo: "intake"; fase: FaseIntake } | { tipo: "dd"; itemId: string };

export interface PontoAtencao {
  id: string;
  severidade: SeveridadePonto;
  area: AreaDd;
  titulo: string;
  explicacao: string;
  onde: OndeCorrigir;
}

const ORDEM_SEVERIDADE: Record<SeveridadePonto, number> = { alta: 0, media: 1, baixa: 2 };

export const LIMITES_PONTOS = {
  concentracaoTop3Media: 50,
  concentracaoTop3Alta: 70,
  clienteUnico: 30,
  dividaSobreEbitda: 3,
  quedaReceita: 0.2,
  anosDreMinimos: 3,
} as const;

function porcentagem(valor: number): string {
  return `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

export function pontosDeAtencao(dados: DadosProcesso, estado: EstadoDd): PontoAtencao[] {
  const pontos: PontoAtencao[] = [];
  const { operacao, financeiro } = dados;

  // Concentração de clientes
  const top3 = operacao.concentracaoTop3Clientes;
  if (top3 > LIMITES_PONTOS.concentracaoTop3Media) {
    pontos.push({
      id: "concentracao_top3",
      severidade: top3 > LIMITES_PONTOS.concentracaoTop3Alta ? "alta" : "media",
      area: "contratos",
      titulo: "Receita concentrada em poucos clientes",
      explicacao: `Os 3 maiores clientes respondem por ${porcentagem(top3)} da receita. Compradores costumam pedir os contratos desses clientes e avaliar o risco de perda.`,
      onde: { tipo: "dd", itemId: "ctr_clientes" },
    });
  }

  const maiorCliente = [...operacao.clientesPrincipais].sort((a, b) => b.percentualReceita - a.percentualReceita)[0];
  if (maiorCliente && maiorCliente.percentualReceita > LIMITES_PONTOS.clienteUnico) {
    pontos.push({
      id: "cliente_unico",
      severidade: "alta",
      area: "contratos",
      titulo: "Dependência de um único cliente",
      explicacao: `Um único cliente representa ${porcentagem(maiorCliente.percentualReceita)} da receita. Verifique prazo, renovação e cláusulas de rescisão do contrato com ele.`,
      onde: { tipo: "dd", itemId: "ctr_clientes" },
    });
  }

  // Dependência de fornecedor
  const fornecedoresCriticos = operacao.fornecedoresPrincipais.filter((f) => f.nivelDependencia === "alta");
  if (fornecedoresCriticos.length > 0) {
    pontos.push({
      id: "fornecedor_critico",
      severidade: "media",
      area: "contratos",
      titulo: "Dependência alta de fornecedor",
      explicacao: `${fornecedoresCriticos.length} fornecedor(es) informado(s) com dependência alta. Compradores avaliam se há contrato formal e alternativas de fornecimento.`,
      onde: { tipo: "dd", itemId: "ctr_fornecedores" },
    });
  }

  // Indicadores financeiros do último ano com dados
  const anos = anosDreComDados(financeiro.dre);
  const ultimo = anos.at(-1);
  const penultimo = anos.at(-2);
  const ebitdaUltimo = ultimo && informadoExplicitamente(ultimo.ebitda) ? ultimo.ebitda : null;

  if (ebitdaUltimo !== null && ebitdaUltimo < 0) {
    pontos.push({
      id: "ebitda_negativo",
      severidade: "alta",
      area: "financeiro",
      titulo: "EBITDA negativo no último exercício",
      explicacao: `O EBITDA informado para ${ultimo!.ano} é ${formatBRL(ebitdaUltimo)}. A operação está consumindo caixa, o que costuma pesar na negociação.`,
      onde: { tipo: "intake", fase: "financeiro" },
    });
  }

  const dividaTotal = financeiro.dividas.reduce((soma, d) => soma + d.valor, 0);
  if (financeiro.possuiDividas === "sim" && ebitdaUltimo !== null && ebitdaUltimo > 0) {
    const multiplo = dividaTotal / ebitdaUltimo;
    if (multiplo > LIMITES_PONTOS.dividaSobreEbitda) {
      pontos.push({
        id: "alavancagem",
        severidade: "alta",
        area: "financeiro",
        titulo: "Endividamento alto em relação ao EBITDA",
        explicacao: `A dívida financeira informada (${formatBRL(dividaTotal)}) equivale a ${multiplo.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} vezes o EBITDA do último ano. Os contratos de dívida e as garantias serão analisados com atenção.`,
        onde: { tipo: "dd", itemId: "fin_endividamento" },
      });
    }
  }

  const pl = financeiro.balanco.patrimonioLiquido;
  if (informadoExplicitamente(pl) && pl < 0) {
    pontos.push({
      id: "pl_negativo",
      severidade: "alta",
      area: "financeiro",
      titulo: "Patrimônio líquido negativo",
      explicacao: `O patrimônio líquido informado é ${formatBRL(pl)}: as obrigações superam os ativos.`,
      onde: { tipo: "intake", fase: "financeiro" },
    });
  }

  if (ultimo && penultimo && penultimo.receitaBruta > 0) {
    const variacao = (ultimo.receitaBruta - penultimo.receitaBruta) / penultimo.receitaBruta;
    if (variacao < -LIMITES_PONTOS.quedaReceita) {
      pontos.push({
        id: "queda_receita",
        severidade: "media",
        area: "financeiro",
        titulo: "Queda relevante de receita",
        explicacao: `A receita bruta caiu ${porcentagem(Math.abs(variacao) * 100)} de ${penultimo.ano} para ${ultimo.ano}. Prepare a explicação do motivo.`,
        onde: { tipo: "intake", fase: "financeiro" },
      });
    }
  }

  if (anos.length < LIMITES_PONTOS.anosDreMinimos) {
    pontos.push({
      id: "historico_curto",
      severidade: "baixa",
      area: "financeiro",
      titulo: "Histórico financeiro curto",
      explicacao: `Há ${anos.length} exercício(s) com dados no DRE. Compradores costumam pedir pelo menos ${LIMITES_PONTOS.anosDreMinimos}.`,
      onde: { tipo: "intake", fase: "financeiro" },
    });
  }

  // Documentos do intake
  const categoriasComArquivo = new Set(dados.documentos.arquivos.map((a) => a.categoria).filter(Boolean));
  const faltando = CATEGORIAS_DOCUMENTO.filter((c) => !categoriasComArquivo.has(c));
  if (faltando.length > 0) {
    pontos.push({
      id: "documentos_faltando",
      severidade: faltando.length >= 3 ? "media" : "baixa",
      area: "financeiro",
      titulo: "Categorias de documentos sem arquivo",
      explicacao: `Sem arquivo em: ${faltando.map((c) => CATEGORIA_DOCUMENTO_LABELS[c]).join(", ")}.`,
      onde: { tipo: "intake", fase: "documentos" },
    });
  }

  // Itens críticos da DD ainda pendentes
  for (const item of itensAplicaveis(dados)) {
    if (item.critico && statusDoItem(estado, item.id) === "pendente") {
      pontos.push({
        id: `dd_${item.id}`,
        severidade: "media",
        area: item.area,
        titulo: `Pendente: ${item.titulo}`,
        explicacao: "Item que quase todo comprador pede logo no início da due diligence.",
        onde: { tipo: "dd", itemId: item.id },
      });
    }
  }

  return pontos.sort((a, b) => ORDEM_SEVERIDADE[a.severidade] - ORDEM_SEVERIDADE[b.severidade]);
}
