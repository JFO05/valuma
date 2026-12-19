import { anosDreComDados, informadoExplicitamente } from "@/lib/valuation/types";
import type { DreAnoFormValues } from "@/lib/intake/schema-financeiro";

/**
 * RG-86: o Teaser mostra números só em faixas largas, calculadas pelo código
 * (nunca pela IA) — preserva o anonimato sem esconder a ordem de grandeza.
 */
const FAIXAS_RECEITA: { ate: number; rotulo: string }[] = [
  { ate: 360_000, rotulo: "até R$ 360 mil" },
  { ate: 1_000_000, rotulo: "entre R$ 360 mil e R$ 1 milhão" },
  { ate: 4_800_000, rotulo: "entre R$ 1 milhão e R$ 4,8 milhões" },
  { ate: 10_000_000, rotulo: "entre R$ 4,8 milhões e R$ 10 milhões" },
  { ate: 30_000_000, rotulo: "entre R$ 10 milhões e R$ 30 milhões" },
  { ate: 100_000_000, rotulo: "entre R$ 30 milhões e R$ 100 milhões" },
];

export function faixaReceita(receita: number): string {
  for (const faixa of FAIXAS_RECEITA) {
    if (receita <= faixa.ate) return faixa.rotulo;
  }
  return "acima de R$ 100 milhões";
}

/** Margem arredondada para baixo em degraus de 5 p.p. (ex.: 17% -> "entre 15% e 20%"). */
export function faixaMargem(margem: number): string {
  if (margem < 0) return "negativa";
  const piso = Math.floor((margem * 100) / 5) * 5;
  return `entre ${piso}% e ${piso + 5}%`;
}

export interface DestaquesFinanceirosTeaser {
  anoBase: number | null;
  faixaReceita: string | null;
  faixaMargemEbitda: string | null;
  anosComDados: number;
}

export function destaquesFinanceirosTeaser(dre: DreAnoFormValues[]): DestaquesFinanceirosTeaser {
  const anos = anosDreComDados(dre);
  const anoBase = anos.at(-1) ?? null;

  if (!anoBase) {
    return { anoBase: null, faixaReceita: null, faixaMargemEbitda: null, anosComDados: 0 };
  }

  const receita = anoBase.receitaBruta > 0 ? anoBase.receitaBruta : null;
  const margem =
    receita !== null && informadoExplicitamente(anoBase.ebitda) ? anoBase.ebitda / receita : null;

  return {
    anoBase: anoBase.ano,
    faixaReceita: receita !== null ? faixaReceita(receita) : null,
    faixaMargemEbitda: margem !== null ? faixaMargem(margem) : null,
    anosComDados: anos.length,
  };
}
