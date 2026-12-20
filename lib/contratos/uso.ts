import { FUSO_CONTRATOS } from "@/lib/contratos/vigencia";

export const TIPOS_USO_IA = ["resultado", "teaser", "im", "chat", "leitura_documento"] as const;
export type TipoUsoIa = (typeof TIPOS_USO_IA)[number];

export const TIPO_USO_IA_LABELS: Record<TipoUsoIa, string> = {
  resultado: "Geração de resultado",
  teaser: "Teaser",
  im: "Information Memorandum",
  chat: "Mensagens do assistente",
  leitura_documento: "Leitura de documento",
};

/** Mês de referência do limite (YYYY-MM) no fuso de São Paulo — mesmo critério de public.registrar_uso_ia. */
export function mesDeReferencia(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO_CONTRATOS,
    year: "numeric",
    month: "2-digit",
  }).format(agora);
}

export interface ResumoUso {
  usado: number;
  limite: number;
  restante: number;
  atingido: boolean;
  /** 0 a 100, para a barra de progresso. */
  percentual: number;
}

export function resumoUso(usado: number, limite: number): ResumoUso {
  const restante = Math.max(0, limite - usado);
  return {
    usado,
    limite,
    restante,
    atingido: usado >= limite,
    percentual: limite > 0 ? Math.min(100, Math.round((usado / limite) * 100)) : 100,
  };
}
