import { z } from "zod";
import { STATUS_CONTRATO, TIPOS_CONTRATO } from "@/lib/contratos/vigencia";

const dataIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe uma data válida");

/** Formulário de contrato da área de administração (RG-97). Mesmo critério do check do banco (fim >= início). */
export const contratoSchema = z
  .object({
    clienteNome: z.string().trim().min(1, "Informe o nome do cliente"),
    tipo: z.enum(TIPOS_CONTRATO),
    inicio: dataIso,
    fim: dataIso,
    status: z.enum(STATUS_CONTRATO),
    limiteIaMensal: z
      .number({ invalid_type_error: "Informe um número" })
      .int("Use um número inteiro")
      .min(0, "Não pode ser negativo"),
    observacoes: z.string().trim(),
  })
  .refine((c) => c.fim >= c.inicio, {
    message: "O fim da vigência não pode ser antes do início.",
    path: ["fim"],
  });

export type ContratoValues = z.infer<typeof contratoSchema>;
