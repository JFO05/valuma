import { z } from "zod";

/** Formulário público "Solicitar proposta" (RG-102). Módulo puro. */
export const PERFIS_PROPOSTA = ["empresa", "escritorio", "outro"] as const;
export type PerfilProposta = (typeof PERFIS_PROPOSTA)[number];

export const PERFIL_PROPOSTA_LABELS: Record<PerfilProposta, string> = {
  empresa: "Quero preparar a minha empresa",
  escritorio: "Sou escritório contábil ou consultoria",
  outro: "Outro",
};

export const STATUS_PROPOSTA = ["nova", "em_contato", "convertida", "descartada"] as const;
export type StatusProposta = (typeof STATUS_PROPOSTA)[number];

export const STATUS_PROPOSTA_LABELS: Record<StatusProposta, string> = {
  nova: "Nova",
  em_contato: "Em contato",
  convertida: "Virou contrato",
  descartada: "Descartada",
};

export const propostaSchema = z.object({
  nome: z.string().trim().min(1, "Informe seu nome").max(200),
  empresa: z.string().trim().min(1, "Informe a empresa").max(200),
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido").max(320),
  telefone: z.string().trim().max(40),
  perfil: z.enum(PERFIS_PROPOSTA),
  mensagem: z.string().trim().max(2000, "Mensagem muito longa (máximo de 2.000 caracteres)"),
  /** Campo-isca escondido: pessoas não o veem; robôs que preenchem tudo, sim. */
  site: z.string().max(0),
});

export type PropostaValues = z.infer<typeof propostaSchema>;
