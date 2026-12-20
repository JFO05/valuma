import { z } from "zod";
import type { CategoriaDocumento } from "@/lib/intake/schema-documentos";

/**
 * Leitura de documentos pela IA (RG-109 a RG-111). Módulo puro, sem I/O —
 * importável pelos scripts `tsx`. A chamada ao modelo fica em
 * lib/ai/leitura-documento.ts; a rota, em app/api/.../due-diligence/analisar.
 */

export type FormatoLeitura = "pdf" | "imagem";

/** Limites da API: imagens até 5 MB; requisição até 32 MB (PDF de 20 MB vira ~27 MB em base64). */
export const LIMITE_IMAGEM_BYTES = 5 * 1024 * 1024;
export const LIMITE_PDF_BYTES = 20 * 1024 * 1024;

const TIPOS_IMAGEM = ["image/jpeg", "image/png"] as const;
export type MediaTypeImagem = (typeof TIPOS_IMAGEM)[number];

/** PDF e imagens JPG/PNG são lidos; DOC/DOCX/XLS/XLSX exigiriam bibliotecas novas (fora do escopo). */
export function formatoLeitura(tipo: string, nome: string): FormatoLeitura | null {
  const nomeMinusculo = nome.toLowerCase();
  if (tipo === "application/pdf" || nomeMinusculo.endsWith(".pdf")) return "pdf";
  if ((TIPOS_IMAGEM as readonly string[]).includes(tipo)) return "imagem";
  if (/\.(jpe?g|png)$/.test(nomeMinusculo)) return "imagem";
  return null;
}

export function mediaTypeImagem(tipo: string, nome: string): MediaTypeImagem {
  if ((TIPOS_IMAGEM as readonly string[]).includes(tipo)) return tipo as MediaTypeImagem;
  return nome.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg";
}

/** Motivo para não ler o arquivo, ou null se pode ser lido. */
export function motivoNaoLegivel(arquivo: { tipo: string; nome: string; tamanho: number }): string | null {
  const formato = formatoLeitura(arquivo.tipo, arquivo.nome);
  if (!formato) return "Formato não suportado para leitura (somente PDF, JPG e PNG).";
  if (formato === "imagem" && arquivo.tamanho > LIMITE_IMAGEM_BYTES) {
    return "Imagem acima de 5 MB não pode ser lida. Envie uma versão menor ou em PDF.";
  }
  if (formato === "pdf" && arquivo.tamanho > LIMITE_PDF_BYTES) return "PDF acima de 20 MB não pode ser lido.";
  return null;
}

export const SEVERIDADES_RISCO = ["alta", "media", "baixa"] as const;
export type SeveridadeRisco = (typeof SEVERIDADES_RISCO)[number];

/** Formato salvo em dd_leituras.resultado — mesmo shape da saída estruturada do modelo. */
export const resultadoLeituraSchema = z.object({
  tipoDocumento: z.string(),
  resumo: z.string(),
  divergencias: z.array(
    z.object({
      campo: z.string(),
      valorNoDocumento: z.string(),
      valorInformado: z.string(),
      observacao: z.string(),
    }),
  ),
  pontosDeRisco: z.array(
    z.object({
      titulo: z.string(),
      descricao: z.string(),
      severidade: z.enum(SEVERIDADES_RISCO),
    }),
  ),
  limitacoes: z.array(z.string()),
});
export type ResultadoLeitura = z.infer<typeof resultadoLeituraSchema>;

export function parseResultadoLeitura(valor: unknown): ResultadoLeitura | null {
  const r = resultadoLeituraSchema.safeParse(valor);
  return r.success ? r.data : null;
}

/** Arquivo do processo que pode ser lido: do intake ou anexado a um item da DD. */
export interface ArquivoLegivel {
  path: string;
  nome: string;
  tipo: string;
  tamanho: number;
  origem: "intake" | "dd";
  categoria: CategoriaDocumento | null;
  /** Item da DD ao qual o arquivo está anexado (origem "dd"). */
  itemId: string | null;
}

/**
 * Lista única de arquivos do processo (intake + anexos da DD), sem repetir
 * path. A rota usa isto para só ler arquivos registrados no processo.
 */
export function arquivosDoProcesso(
  intake: { path: string; nome: string; tipo: string; tamanho: number; categoria?: CategoriaDocumento }[],
  dd: { itemId: string; categoria: CategoriaDocumento | null; arquivos: { path: string; nome: string; tipo: string; tamanho: number }[] }[],
): ArquivoLegivel[] {
  const vistos = new Set<string>();
  const lista: ArquivoLegivel[] = [];
  for (const a of intake) {
    if (vistos.has(a.path)) continue;
    vistos.add(a.path);
    lista.push({ path: a.path, nome: a.nome, tipo: a.tipo, tamanho: a.tamanho, origem: "intake", categoria: a.categoria ?? null, itemId: null });
  }
  for (const item of dd) {
    for (const a of item.arquivos) {
      if (vistos.has(a.path)) continue;
      vistos.add(a.path);
      lista.push({ path: a.path, nome: a.nome, tipo: a.tipo, tamanho: a.tamanho, origem: "dd", categoria: item.categoria, itemId: item.itemId });
    }
  }
  return lista;
}
