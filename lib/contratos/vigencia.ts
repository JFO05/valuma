/**
 * Acesso por contrato de serviço (V6 — docs/REGRAS_NEGOCIO_VALUMA_V6.md,
 * RG-92 a RG-99). Módulo puro, sem I/O.
 *
 * Mesmo critério da função SQL public.contrato_vigente: as datas são
 * comparadas no fuso de São Paulo, e um contrato é vigente quando está com
 * status "ativo" e hoje está entre início e fim (inclusive).
 */
export const STATUS_CONTRATO = ["ativo", "suspenso", "encerrado"] as const;
export type StatusContrato = (typeof STATUS_CONTRATO)[number];

export const STATUS_CONTRATO_LABELS: Record<StatusContrato, string> = {
  ativo: "Ativo",
  suspenso: "Suspenso",
  encerrado: "Encerrado",
};

export const TIPOS_CONTRATO = ["empresa", "escritorio"] as const;
export type TipoContrato = (typeof TIPOS_CONTRATO)[number];

export const TIPO_CONTRATO_LABELS: Record<TipoContrato, string> = {
  empresa: "Empresa",
  escritorio: "Escritório / consultoria",
};

export type SituacaoContrato = "vigente" | "a_iniciar" | "vencido" | "suspenso" | "encerrado";

export const SITUACAO_CONTRATO_LABELS: Record<SituacaoContrato, string> = {
  vigente: "Vigente",
  a_iniciar: "Ainda não iniciado",
  vencido: "Vencido",
  suspenso: "Suspenso",
  encerrado: "Encerrado",
};

export const FUSO_CONTRATOS = "America/Sao_Paulo";

/** Data de hoje (YYYY-MM-DD) no fuso de São Paulo. */
export function hojeEmSaoPaulo(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO_CONTRATOS,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(agora);
}

export function situacaoContrato(
  contrato: { status: StatusContrato; inicio: string; fim: string },
  hoje: string,
): SituacaoContrato {
  if (contrato.status === "encerrado") return "encerrado";
  if (contrato.status === "suspenso") return "suspenso";
  if (hoje < contrato.inicio) return "a_iniciar";
  if (hoje > contrato.fim) return "vencido";
  return "vigente";
}

/** Data YYYY-MM-DD exibida como DD/MM/AAAA, sem passar por Date (evita deslocar o dia pelo fuso). */
export function formatarData(data: string): string {
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}`;
}
