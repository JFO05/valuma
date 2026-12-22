import { z } from "zod";
import { PORTE_OPTIONS, SETOR_OPTIONS, UF_OPTIONS } from "@/lib/intake/schema-perfil";

/**
 * Matchmaking (V10 — docs/REGRAS_NEGOCIO_VALUMA_V10.md, RG-117 a RG-123).
 * Módulo puro, sem I/O.
 */

export const TIPOS_COMPRADOR = ["estrategico", "financeiro", "pessoa_fisica", "outro"] as const;
export type TipoComprador = (typeof TIPOS_COMPRADOR)[number];

export const TIPO_COMPRADOR_LABELS: Record<TipoComprador, string> = {
  estrategico: "Estratégico (empresa do setor)",
  financeiro: "Fundo / investidor financeiro",
  pessoa_fisica: "Pessoa física",
  outro: "Outro",
};

export const OPERACOES = ["total", "majoritaria", "minoritaria"] as const;
export type Operacao = (typeof OPERACOES)[number];

export const OPERACAO_LABELS: Record<Operacao, string> = {
  total: "Venda total (100%)",
  majoritaria: "Participação majoritária",
  minoritaria: "Participação minoritária",
};

/** Funil de contato (RG-120). "descartado" pode vir de qualquer etapa e exige motivo. */
export const ETAPAS_FUNIL = [
  "selecionado",
  "teaser_enviado",
  "nda_assinado",
  "im_enviado",
  "negociacao",
  "fechado",
  "descartado",
] as const;
export type EtapaFunil = (typeof ETAPAS_FUNIL)[number];

export const ETAPA_FUNIL_LABELS: Record<EtapaFunil, string> = {
  selecionado: "Selecionado",
  teaser_enviado: "Teaser enviado",
  nda_assinado: "NDA assinado",
  im_enviado: "IM enviado",
  negociacao: "Em negociação",
  fechado: "Negócio fechado",
  descartado: "Descartado",
};

const texto = (max: number, rotulo: string) =>
  z.string().trim().max(max, `${rotulo} muito longo (máximo de ${max.toLocaleString("pt-BR")} caracteres)`);

/** Valor monetário opcional: vazio vira null. */
const valorOpcional = z.preprocess(
  (v) => (v === "" || v === undefined ? null : v),
  z.coerce.number().nonnegative("Informe um valor positivo").finite().nullable(),
);

function faixaValida(min: number | null, max: number | null): boolean {
  return min === null || max === null || min <= max;
}

/** Cadastro de comprador da carteira do contrato (RG-117). Listas vazias = sem restrição. */
export const compradorSchema = z
  .object({
    nome: z.string().trim().min(1, "Informe o nome do comprador").max(160, "Nome muito longo"),
    tipo: z.enum(TIPOS_COMPRADOR),
    contatoNome: texto(160, "Nome do contato"),
    contatoEmail: z.union([z.literal(""), z.string().trim().toLowerCase().email("E-mail do contato inválido").max(254)]),
    contatoTelefone: texto(40, "Telefone"),
    setores: z.array(z.enum(SETOR_OPTIONS)).max(SETOR_OPTIONS.length),
    ufs: z.array(z.enum(UF_OPTIONS)).max(UF_OPTIONS.length),
    portes: z.array(z.enum(PORTE_OPTIONS)).max(PORTE_OPTIONS.length),
    operacoes: z.array(z.enum(OPERACOES)).max(OPERACOES.length),
    receitaMin: valorOpcional,
    receitaMax: valorOpcional,
    valorMin: valorOpcional,
    valorMax: valorOpcional,
    observacoes: texto(2000, "Observações"),
  })
  .refine((c) => faixaValida(c.receitaMin, c.receitaMax), {
    message: "A receita mínima não pode ser maior que a máxima.",
    path: ["receitaMax"],
  })
  .refine((c) => faixaValida(c.valorMin, c.valorMax), {
    message: "O valor mínimo não pode ser maior que o máximo.",
    path: ["valorMax"],
  });
export type CompradorValues = z.infer<typeof compradorSchema>;

/** O que o vendedor aceita negociar (RG-119). Vazio = ainda não definido (não restringe). */
export const preferenciaVendaSchema = z.object({
  operacoesAceitas: z.array(z.enum(OPERACOES)).max(OPERACOES.length),
});
export type PreferenciaVendaValues = z.infer<typeof preferenciaVendaSchema>;

/** Atualização de uma oportunidade do funil (RG-120): descartar exige motivo. */
export const oportunidadeSchema = z
  .object({
    etapa: z.enum(ETAPAS_FUNIL),
    motivoDescarte: texto(1000, "Motivo"),
    anotacoes: texto(4000, "Anotações"),
  })
  .refine((o) => o.etapa !== "descartado" || o.motivoDescarte.length > 0, {
    message: "Informe o motivo do descarte.",
    path: ["motivoDescarte"],
  });
export type OportunidadeValues = z.infer<typeof oportunidadeSchema>;

export const FILTROS_ATIVOS = ["ativos", "inativos", "todos"] as const;
export type FiltroAtivos = (typeof FILTROS_ATIVOS)[number];
