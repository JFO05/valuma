import type { ReactNode } from "react";
import { formatBRL } from "@/lib/format";
import { CAMPOS_BALANCO } from "@/lib/intake/campos-financeiros";
import { DISCLAIMER_OFICIAL } from "@/lib/content/disclaimer";
import { destaquesFinanceirosTeaser } from "@/lib/documentos/faixas";
import { SECOES_POR_TIPO, type TipoDocumento } from "@/lib/documentos/tipos";
import type { DadosProcesso, ResultadoValuation } from "@/lib/valuation/types";
import { TabelaDre } from "@/components/documentos/tabela-dre";

/**
 * Seções de dados dos documentos (RG-84): renderizadas pelo código a partir
 * dos dados atuais do processo — nunca pela IA, nunca editáveis.
 */

const NAO_INFORMADO = "Não informado";

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-zinc-50 py-1.5 text-sm dark:border-zinc-800/60">
      <span className="text-zinc-600 dark:text-zinc-400">{rotulo}</span>
      <span className="text-right tabular-nums text-ink dark:text-zinc-50">{valor}</span>
    </div>
  );
}

function DadosTeaser({ dados }: { dados: DadosProcesso }) {
  const destaques = destaquesFinanceirosTeaser(dados.financeiro.dre);
  return (
    <div className="flex flex-col">
      <Linha
        rotulo={`Receita bruta anual${destaques.anoBase ? ` (${destaques.anoBase})` : ""}`}
        valor={destaques.faixaReceita ?? NAO_INFORMADO}
      />
      <Linha rotulo="Margem EBITDA" valor={destaques.faixaMargemEbitda ?? NAO_INFORMADO} />
      <Linha rotulo="Anos de histórico financeiro informados" valor={String(destaques.anosComDados)} />
      <p className="mt-2 text-xs text-zinc-500">Valores apresentados em faixas para preservar o anonimato.</p>
    </div>
  );
}

function DadosFinanceirosIm({ dados }: { dados: DadosProcesso }) {
  const { financeiro } = dados;
  const moeda = (v: number | undefined) =>
    typeof v === "number" && Number.isFinite(v) ? formatBRL(v) : NAO_INFORMADO;

  return (
    <div className="flex flex-col gap-4">
      <TabelaDre dre={financeiro.dre} />
      <div className="flex flex-col">
        {CAMPOS_BALANCO.map((campo) => (
          <Linha key={campo.chave} rotulo={campo.label} valor={moeda(financeiro.balanco[campo.chave])} />
        ))}
        <Linha rotulo="Caixa e equivalentes de caixa" valor={moeda(financeiro.caixaEquivalentes)} />
        <Linha
          rotulo="Dívidas financeiras"
          valor={
            financeiro.possuiDividas === "nao"
              ? "Não possui"
              : financeiro.possuiDividas === "sim"
                ? formatBRL(financeiro.dividas.reduce((soma, d) => soma + d.valor, 0))
                : NAO_INFORMADO
          }
        />
      </div>
      <p className="text-xs text-zinc-500">Dados informados pela empresa, sem auditoria.</p>
    </div>
  );
}

function DadosValuationIm({ resultado }: { resultado: ResultadoValuation | null }) {
  if (!resultado) {
    return <p className="text-sm text-zinc-600 dark:text-zinc-400">Estimativa ainda não gerada no ValuM&amp;A para este processo.</p>;
  }

  const metodos: [string, number | null][] = [
    ["Múltiplo de EBITDA", resultado.valuationEbitda],
    ["Fluxo de caixa descontado (DCF)", resultado.valuationDcf],
    ["Patrimonial", resultado.valuationPatrimonial],
  ];

  return (
    <div className="flex flex-col">
      <Linha
        rotulo="Estimativa preliminar de Equity Value"
        valor={resultado.valuationFinal !== null ? formatBRL(resultado.valuationFinal) : "Não disponível para este cenário"}
      />
      {metodos.map(([rotulo, valor]) => (
        <Linha key={rotulo} rotulo={rotulo} valor={valor !== null ? formatBRL(valor) : "Não aplicável"} />
      ))}
      <Linha rotulo="Índice de Prontidão Informacional" valor={`${resultado.scoreTotal.toFixed(0)}%`} />
      <p className="mt-2 text-xs text-zinc-500">{DISCLAIMER_OFICIAL}</p>
    </div>
  );
}

/** Mapa chave da seção -> conteúdo renderizado, para as seções de dados de um tipo. */
export function blocosDeDados(
  tipo: TipoDocumento,
  dados: DadosProcesso,
  resultado: ResultadoValuation | null,
): Record<string, ReactNode> {
  const blocos: Record<string, ReactNode> = {};
  for (const secao of SECOES_POR_TIPO[tipo]) {
    if (secao.tipo === "dados_teaser") blocos[secao.chave] = <DadosTeaser dados={dados} />;
    if (secao.tipo === "dados_financeiros") blocos[secao.chave] = <DadosFinanceirosIm dados={dados} />;
    if (secao.tipo === "dados_valuation") blocos[secao.chave] = <DadosValuationIm resultado={resultado} />;
  }
  return blocos;
}
