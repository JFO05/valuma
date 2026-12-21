import { z } from "zod";

/**
 * White-label para escritórios (V9 — docs/REGRAS_NEGOCIO_VALUMA_V9.md,
 * RG-112 a RG-116). Módulo puro, sem I/O — importável pelos scripts `tsx`.
 */

export const BUCKET_MARCAS = "marcas";

/** Contraste mínimo da cor da marca sobre fundo branco (WCAG, elementos gráficos e texto grande). */
export const CONTRASTE_MINIMO = 3;

export const LOGO_TAMANHO_MAXIMO_BYTES = 1024 * 1024;
/** SVG fica de fora de propósito: pode carregar script. */
export const LOGO_TIPOS_PERMITIDOS = ["image/png", "image/jpeg", "image/webp"] as const;

const HEX = /^#[0-9a-f]{6}$/;

function canalLinear(valor255: number): number {
  const c = valor255 / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Luminância relativa (WCAG 2) de uma cor `#rrggbb`. */
export function luminancia(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return 0.2126 * canalLinear(r) + 0.7152 * canalLinear(g) + 0.0722 * canalLinear(b);
}

/** Razão de contraste da cor sobre branco (1 a 21). */
export function contrasteSobreBranco(hex: string): number {
  return (1 + 0.05) / (luminancia(hex) + 0.05);
}

export function corLegivel(hex: string): boolean {
  return HEX.test(hex) && contrasteSobreBranco(hex) >= CONTRASTE_MINIMO;
}

export function normalizarCor(valor: string): string {
  return valor.trim().toLowerCase();
}

export const marcaSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(1, "Informe o nome do escritório.")
    .max(80, "Nome muito longo (máximo de 80 caracteres)."),
  cor: z
    .string()
    .transform(normalizarCor)
    .refine((c) => HEX.test(c), "Use uma cor no formato #RRGGBB.")
    .refine(
      (c) => !HEX.test(c) || contrasteSobreBranco(c) >= CONTRASTE_MINIMO,
      "Cor clara demais: ela some sobre o fundo branco dos PDFs. Escolha um tom mais escuro.",
    ),
});
export type MarcaValues = z.infer<typeof marcaSchema>;

export const COR_PADRAO_MARCA = "#1c1917";

/** RG-112: só contratos de escritório têm marca própria. */
export function marcaPermitida(tipoContrato: string | null | undefined): boolean {
  return tipoContrato === "escritorio";
}

/** Mensagem de erro do logo, ou null se o arquivo serve. */
export function validarLogo(arquivo: { type: string; size: number }): string | null {
  if (!(LOGO_TIPOS_PERMITIDOS as readonly string[]).includes(arquivo.type)) {
    return "Use um logo em PNG, JPG ou WEBP.";
  }
  if (arquivo.size > LOGO_TAMANHO_MAXIMO_BYTES) return "Logo muito grande (máximo de 1 MB).";
  return null;
}

/** Marca pronta para exibir (header e PDFs). */
export interface MarcaAtiva {
  nome: string;
  cor: string;
  logoUrl: string | null;
}

/** Path do logo no bucket: só dentro da pasta do contrato. */
export function logoPathValido(contratoId: string, path: string): boolean {
  return path.startsWith(`${contratoId}/`) && !path.includes("..") && path.length <= 300;
}
