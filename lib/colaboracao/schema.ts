import { z } from "zod";

/**
 * Portal do contador/advogado (V4 — docs/REGRAS_NEGOCIO_VALUMA_V4.md,
 * RG-78 a RG-83). Módulo puro, sem I/O — importável pelos scripts `tsx`.
 */
export const PAPEIS_PROFISSIONAL = ["contador", "advogado"] as const;
export type PapelProfissional = (typeof PAPEIS_PROFISSIONAL)[number];

export const PAPEL_LABELS: Record<PapelProfissional, string> = {
  contador: "Contador",
  advogado: "Advogado",
};

export const STATUS_VALIDACAO = ["validado", "com_ressalvas", "nao_validado"] as const;
export type StatusValidacao = (typeof STATUS_VALIDACAO)[number];

export const STATUS_VALIDACAO_LABELS: Record<StatusValidacao, string> = {
  validado: "Validado",
  com_ressalvas: "Validado com ressalvas",
  nao_validado: "Não validado",
};

/** O acesso do profissional é casado pelo e-mail (RG-78) — normalizar sempre, no convite e na comparação. */
export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

export const conviteSchema = z.object({
  email: z
    .string()
    .transform(normalizarEmail)
    .pipe(z.string().email("Informe um e-mail válido")),
  papel: z.enum(PAPEIS_PROFISSIONAL),
});
export type ConviteValues = z.infer<typeof conviteSchema>;

export const validacaoSchema = z
  .object({
    status: z.enum(STATUS_VALIDACAO),
    comentario: z.string().trim(),
    registroProfissional: z.string().trim(),
  })
  .refine((v) => v.status === "validado" || v.comentario.length > 0, {
    message: "Descreva as ressalvas ou o motivo da não validação.",
    path: ["comentario"],
  });
export type ValidacaoValues = z.infer<typeof validacaoSchema>;
