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
