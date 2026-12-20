import { z } from "zod";
import { STATUS_ITEM_DD } from "@/lib/due-diligence/progresso";

/** Atualização de um item do checklist pela equipe (RG-105). */
export const itemDdSchema = z.object({
  status: z.enum(STATUS_ITEM_DD),
  observacao: z.string().trim().max(2000, "Observação muito longa (máximo de 2.000 caracteres)"),
  responsavel: z.string().trim().max(200, "Nome do responsável muito longo"),
});
export type ItemDdValues = z.infer<typeof itemDdSchema>;

export const STATUS_REVISAO_DD = ["revisado", "com_ressalva"] as const;
export type StatusRevisaoDd = (typeof STATUS_REVISAO_DD)[number];

export const STATUS_REVISAO_DD_LABELS: Record<StatusRevisaoDd, string> = {
  revisado: "Revisado",
  com_ressalva: "Com ressalva",
};

/** Revisão de um item pelo profissional convidado (RG-107): ressalva exige comentário. */
export const revisaoDdSchema = z
  .object({
    status: z.enum(STATUS_REVISAO_DD),
    comentario: z.string().trim().max(2000, "Comentário muito longo (máximo de 2.000 caracteres)"),
  })
  .refine((r) => r.status === "revisado" || r.comentario.length > 0, {
    message: "Descreva a ressalva.",
    path: ["comentario"],
  });
export type RevisaoDdValues = z.infer<typeof revisaoDdSchema>;

/** Pergunta da equipe ou do profissional convidado (RG-108), opcionalmente ligada a um item. */
export const perguntaDdSchema = z.object({
  pergunta: z
    .string()
    .trim()
    .min(1, "Escreva a pergunta.")
    .max(2000, "Pergunta muito longa (máximo de 2.000 caracteres)"),
  itemId: z.string().trim().max(100).nullable(),
});
export type PerguntaDdValues = z.infer<typeof perguntaDdSchema>;

/** Resposta da equipe (RG-108). */
export const respostaDdSchema = z.object({
  resposta: z
    .string()
    .trim()
    .min(1, "Escreva a resposta.")
    .max(4000, "Resposta muito longa (máximo de 4.000 caracteres)"),
});
export type RespostaDdValues = z.infer<typeof respostaDdSchema>;

export const AUTOR_PAPEIS_DD = ["equipe", "contador", "advogado"] as const;
export type AutorPapelDd = (typeof AUTOR_PAPEIS_DD)[number];

export const AUTOR_PAPEL_DD_LABELS: Record<AutorPapelDd, string> = {
  equipe: "Equipe",
  contador: "Contador",
  advogado: "Advogado",
};

export const FILTROS_PERGUNTAS = ["todas", "abertas", "respondidas"] as const;
export type FiltroPerguntas = (typeof FILTROS_PERGUNTAS)[number];

/** Uma pergunta está aberta enquanto não tem resposta. */
export function perguntaAberta(p: { resposta: string | null }): boolean {
  return p.resposta === null || p.resposta.trim().length === 0;
}

export function filtrarPerguntas<T extends { resposta: string | null }>(perguntas: T[], filtro: FiltroPerguntas): T[] {
  if (filtro === "abertas") return perguntas.filter(perguntaAberta);
  if (filtro === "respondidas") return perguntas.filter((p) => !perguntaAberta(p));
  return perguntas;
}

/** Abertas primeiro; dentro de cada grupo, as mais recentes primeiro. */
export function ordenarPerguntas<T extends { resposta: string | null; criadoEm: string }>(perguntas: T[]): T[] {
  return [...perguntas].sort((a, b) => {
    const abertaA = perguntaAberta(a) ? 0 : 1;
    const abertaB = perguntaAberta(b) ? 0 : 1;
    if (abertaA !== abertaB) return abertaA - abertaB;
    return b.criadoEm.localeCompare(a.criadoEm);
  });
}
