import { formatBRL } from "@/lib/format";
import {
  PORTE_LABELS,
  PORTE_OPTIONS,
  SETOR_LABELS,
  UF_OPTIONS,
  setorReconhecido,
  type PorteOption,
  type SetorOption,
} from "@/lib/intake/schema-perfil";
import type { DreAnoFormValues } from "@/lib/intake/schema-financeiro";
import { anosDreComDados } from "@/lib/valuation/types";
import { regiaoDaUf } from "@/lib/matchmaking/regioes";
import { OPERACAO_LABELS, type Operacao } from "@/lib/matchmaking/schema";

/**
 * Nota de compatibilidade empresa × comprador (RG-118). Regras fixas, sem IA:
 * cada critério tem um peso, e a nota é a fração dos pontos possíveis entre
 * os critérios que deu para avaliar. Módulo puro — não sabe de onde veio o
 * comprador (carteira do contrato hoje; conta própria na fase 2, RG-123).
 */

export const CRITERIOS_MATCH = ["setor", "valor", "receita", "regiao", "porte", "operacao"] as const;
export type CriterioMatch = (typeof CRITERIOS_MATCH)[number];

export const PESOS_MATCH: Record<CriterioMatch, number> = {
  setor: 30,
  valor: 25,
  receita: 15,
  regiao: 15,
  porte: 10,
  operacao: 5,
};

export const CRITERIO_MATCH_LABELS: Record<CriterioMatch, string> = {
  setor: "Setor",
  valor: "Faixa de valor",
  receita: "Faixa de receita",
  regiao: "Região",
  porte: "Porte",
  operacao: "Tipo de operação",
};

/** Fora da faixa por até 20% ainda vale meio ponto. */
export const TOLERANCIA_FAIXA = 0.2;

/** Nota mínima para aparecer nas sugestões (a tela permite mostrar todos). */
export const NOTA_MINIMA_SUGESTAO = 50;

export type SituacaoCriterio = "compativel" | "parcial" | "incompativel" | "sem_restricao" | "nao_avaliado";

export interface CriterioAvaliado {
  criterio: CriterioMatch;
  situacao: SituacaoCriterio;
  peso: number;
  /** Pontos obtidos; null quando não avaliado. */
  pontos: number | null;
  motivo: string;
}

export interface Compatibilidade {
  /** 0 a 100; null quando nenhum critério pôde ser avaliado. */
  nota: number | null;
  avaliados: number;
  total: number;
  criterios: CriterioAvaliado[];
  /** Incompatível em setor ou valor — vai para o fim da lista, mesmo com nota alta. */
  incompativelEmCriterioChave: boolean;
}

/** Lado da empresa, já normalizado. null = dado não disponível. */
export interface EmpresaMatch {
  setor: SetorOption | null;
  porte: PorteOption | null;
  uf: string | null;
  receita: number | null;
  valor: number | null;
  operacoesAceitas: Operacao[];
}

/** O que o comprador procura. Lista vazia ou faixa sem limites = sem restrição. */
export interface PerfilComprador {
  setores: string[];
  ufs: string[];
  portes: string[];
  operacoes: string[];
  receitaMin: number | null;
  receitaMax: number | null;
  valorMin: number | null;
  valorMax: number | null;
}

function pontosDe(situacao: SituacaoCriterio, peso: number): number | null {
  switch (situacao) {
    case "compativel":
    case "sem_restricao":
      return peso;
    case "parcial":
      return peso / 2;
    case "incompativel":
      return 0;
    case "nao_avaliado":
      return null;
  }
}

function criterio(c: CriterioMatch, situacao: SituacaoCriterio, motivo: string): CriterioAvaliado {
  const peso = PESOS_MATCH[c];
  return { criterio: c, situacao, peso, pontos: pontosDe(situacao, peso), motivo };
}

function descreverFaixa(min: number | null, max: number | null): string {
  if (min !== null && max !== null) return `de ${formatBRL(min)} a ${formatBRL(max)}`;
  if (min !== null) return `a partir de ${formatBRL(min)}`;
  return `até ${formatBRL(max ?? 0)}`;
}

/** Situação de um valor em relação a uma faixa (com a tolerância de RG-118). */
export function situacaoNaFaixa(valor: number, min: number | null, max: number | null): "compativel" | "parcial" | "incompativel" {
  if ((min === null || valor >= min) && (max === null || valor <= max)) return "compativel";
  if (min !== null && valor < min) return valor >= min * (1 - TOLERANCIA_FAIXA) ? "parcial" : "incompativel";
  if (max !== null && valor > max) return valor <= max * (1 + TOLERANCIA_FAIXA) ? "parcial" : "incompativel";
  return "incompativel";
}

function avaliarFaixa(
  c: "valor" | "receita",
  valor: number | null,
  min: number | null,
  max: number | null,
): CriterioAvaliado {
  const nomeValor = c === "valor" ? "valor estimado" : "receita bruta";
  if (min === null && max === null) return criterio(c, "sem_restricao", "O comprador não definiu faixa.");
  const faixa = descreverFaixa(min, max);
  if (valor === null) {
    return criterio(
      c,
      "nao_avaliado",
      c === "valor" ? "A empresa ainda não tem resultado de valuation." : "A empresa não tem receita informada na DRE.",
    );
  }
  const situacao = situacaoNaFaixa(valor, min, max);
  const atual = `${nomeValor} de ${formatBRL(valor)}`;
  if (situacao === "compativel") return criterio(c, situacao, `${atual}, dentro da faixa buscada (${faixa}).`);
  if (situacao === "parcial") return criterio(c, situacao, `${atual}, um pouco fora da faixa buscada (${faixa}).`);
  return criterio(c, situacao, `${atual}, fora da faixa buscada (${faixa}).`);
}

function listar(valores: string[], labels: Record<string, string>): string {
  return valores.map((v) => labels[v] ?? v).join(", ");
}

export function calcularCompatibilidade(empresa: EmpresaMatch, comprador: PerfilComprador): Compatibilidade {
  const criterios: CriterioAvaliado[] = [];

  // Setor
  if (comprador.setores.length === 0) {
    criterios.push(criterio("setor", "sem_restricao", "O comprador não restringe setor."));
  } else if (!empresa.setor) {
    criterios.push(criterio("setor", "nao_avaliado", "O setor da empresa não está na lista de setores do app."));
  } else if (comprador.setores.includes(empresa.setor)) {
    criterios.push(criterio("setor", "compativel", `Busca empresas de ${SETOR_LABELS[empresa.setor]}.`));
  } else {
    criterios.push(
      criterio(
        "setor",
        "incompativel",
        `Busca ${listar(comprador.setores, SETOR_LABELS)}; a empresa é de ${SETOR_LABELS[empresa.setor]}.`,
      ),
    );
  }

  criterios.push(avaliarFaixa("valor", empresa.valor, comprador.valorMin, comprador.valorMax));
  criterios.push(avaliarFaixa("receita", empresa.receita, comprador.receitaMin, comprador.receitaMax));

  // Região: mesma UF = compatível; outra UF da mesma região = meio ponto.
  if (comprador.ufs.length === 0) {
    criterios.push(criterio("regiao", "sem_restricao", "O comprador não restringe localização."));
  } else if (!empresa.uf) {
    criterios.push(criterio("regiao", "nao_avaliado", "A UF da empresa não foi informada."));
  } else if (comprador.ufs.includes(empresa.uf)) {
    criterios.push(criterio("regiao", "compativel", `Busca empresas em ${empresa.uf}.`));
  } else {
    const regiao = regiaoDaUf(empresa.uf);
    const mesmaRegiao = regiao !== null && comprador.ufs.some((uf) => regiaoDaUf(uf) === regiao);
    criterios.push(
      mesmaRegiao
        ? criterio("regiao", "parcial", `Busca ${comprador.ufs.join(", ")}; a empresa está em ${empresa.uf}, na mesma região (${regiao}).`)
        : criterio("regiao", "incompativel", `Busca ${comprador.ufs.join(", ")}; a empresa está em ${empresa.uf}.`),
    );
  }

  // Porte
  if (comprador.portes.length === 0) {
    criterios.push(criterio("porte", "sem_restricao", "O comprador não restringe porte."));
  } else if (!empresa.porte) {
    criterios.push(criterio("porte", "nao_avaliado", "O porte da empresa não foi informado."));
  } else if (comprador.portes.includes(empresa.porte)) {
    criterios.push(criterio("porte", "compativel", `Busca ${PORTE_LABELS[empresa.porte].toLowerCase()}.`));
  } else {
    criterios.push(
      criterio(
        "porte",
        "incompativel",
        `Busca ${listar(comprador.portes, PORTE_LABELS).toLowerCase()}; a empresa é ${PORTE_LABELS[empresa.porte].toLowerCase()}.`,
      ),
    );
  }

  // Tipo de operação
  if (comprador.operacoes.length === 0) {
    criterios.push(criterio("operacao", "sem_restricao", "O comprador não restringe o tipo de operação."));
  } else if (empresa.operacoesAceitas.length === 0) {
    criterios.push(criterio("operacao", "nao_avaliado", "O vendedor ainda não definiu o que aceita negociar."));
  } else {
    const comuns = comprador.operacoes.filter((o) => empresa.operacoesAceitas.includes(o as Operacao));
    criterios.push(
      comuns.length > 0
        ? criterio("operacao", "compativel", `Ambos aceitam: ${listar(comuns, OPERACAO_LABELS).toLowerCase()}.`)
        : criterio(
            "operacao",
            "incompativel",
            `O comprador busca ${listar(comprador.operacoes, OPERACAO_LABELS).toLowerCase()}; o vendedor aceita ${listar(empresa.operacoesAceitas, OPERACAO_LABELS).toLowerCase()}.`,
          ),
    );
  }

  const avaliadosLista = criterios.filter((c) => c.pontos !== null);
  const possiveis = avaliadosLista.reduce((s, c) => s + c.peso, 0);
  const obtidos = avaliadosLista.reduce((s, c) => s + (c.pontos ?? 0), 0);

  return {
    nota: possiveis > 0 ? Math.round((obtidos / possiveis) * 100) : null,
    avaliados: avaliadosLista.length,
    total: criterios.length,
    criterios,
    incompativelEmCriterioChave: criterios.some(
      (c) => (c.criterio === "setor" || c.criterio === "valor") && c.situacao === "incompativel",
    ),
  };
}

/** Resumo legível do que o comprador procura (uma linha por critério com restrição). */
export function descreverPreferencias(c: PerfilComprador): string[] {
  const linhas: string[] = [];
  if (c.setores.length > 0) linhas.push(`Setores: ${listar(c.setores, SETOR_LABELS)}`);
  if (c.valorMin !== null || c.valorMax !== null) linhas.push(`Valor: ${descreverFaixa(c.valorMin, c.valorMax)}`);
  if (c.receitaMin !== null || c.receitaMax !== null) linhas.push(`Receita: ${descreverFaixa(c.receitaMin, c.receitaMax)}`);
  if (c.ufs.length > 0) linhas.push(`UFs: ${c.ufs.join(", ")}`);
  if (c.portes.length > 0) linhas.push(`Porte: ${listar(c.portes, PORTE_LABELS)}`);
  if (c.operacoes.length > 0) linhas.push(`Operação: ${listar(c.operacoes, OPERACAO_LABELS)}`);
  return linhas;
}

/** Compatíveis primeiro: sem incompatibilidade em setor/valor, depois nota (maior primeiro), depois nome. */
export function ordenarCompradores<T extends { nome: string; compatibilidade: Compatibilidade }>(itens: T[]): T[] {
  return [...itens].sort((a, b) => {
    const chave = Number(a.compatibilidade.incompativelEmCriterioChave) - Number(b.compatibilidade.incompativelEmCriterioChave);
    if (chave !== 0) return chave;
    const notaA = a.compatibilidade.nota ?? -1;
    const notaB = b.compatibilidade.nota ?? -1;
    if (notaA !== notaB) return notaB - notaA;
    return a.nome.localeCompare(b.nome, "pt-BR");
  });
}

/** Aparece nas sugestões padrão: nota ≥ mínima e sem incompatibilidade em setor/valor. */
export function sugerido(c: Compatibilidade): boolean {
  return c.nota !== null && c.nota >= NOTA_MINIMA_SUGESTAO && !c.incompativelEmCriterioChave;
}

/** Receita bruta do ano mais recente com dados na DRE; null se não houver. */
export function receitaMaisRecente(dre: DreAnoFormValues[]): number | null {
  const anos = anosDreComDados(dre).filter((a) => a.receitaBruta > 0);
  return anos.length > 0 ? anos[anos.length - 1].receitaBruta : null;
}

/** Monta o lado da empresa a partir dos dados do intake, do resultado e da preferência do vendedor. */
export function empresaParaMatch(
  dados: {
    perfil: { setor: string; porte: string; uf: string };
    financeiro: { dre: DreAnoFormValues[] };
  },
  valuationFinal: number | null,
  operacoesAceitas: Operacao[],
): EmpresaMatch {
  const { perfil } = dados;
  return {
    setor: setorReconhecido(perfil.setor) ? perfil.setor : null,
    porte: (PORTE_OPTIONS as readonly string[]).includes(perfil.porte) ? (perfil.porte as PorteOption) : null,
    uf: (UF_OPTIONS as readonly string[]).includes(perfil.uf) ? perfil.uf : null,
    receita: receitaMaisRecente(dados.financeiro.dre),
    valor: typeof valuationFinal === "number" && Number.isFinite(valuationFinal) && valuationFinal > 0 ? valuationFinal : null,
    operacoesAceitas,
  };
}
