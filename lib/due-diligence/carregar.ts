import type { SupabaseClient } from "@supabase/supabase-js";
import type { StatusItemDd, EstadoDd } from "@/lib/due-diligence/progresso";
import type { AutorPapelDd, StatusRevisaoDd } from "@/lib/due-diligence/schema";
import { parseResultadoLeitura, type ResultadoLeitura } from "@/lib/due-diligence/leitura";
import type { PapelProfissional } from "@/lib/colaboracao/schema";

export interface ArquivoDd {
  nome: string;
  path: string;
  tamanho: number;
  tipo: string;
  enviadoEm: string;
}

export interface EstadoItemDd {
  itemId: string;
  status: StatusItemDd;
  observacao: string;
  responsavel: string;
  arquivos: ArquivoDd[];
  atualizadoEm: string;
}

export interface RevisaoDd {
  id: string;
  colaboradorId: string;
  itemId: string;
  status: StatusRevisaoDd;
  comentario: string;
  atualizadoEm: string;
  /** Visível para a equipe; o colaborador só vê as próprias revisões (RLS). */
  email: string | null;
  papel: PapelProfissional | null;
}

/** Estado salvo dos itens da DD (RG-105). A RLS decide quem lê. */
export async function carregarEstadoItensDd(
  supabase: SupabaseClient,
  processoId: string,
): Promise<Map<string, EstadoItemDd>> {
  const { data, error } = await supabase
    .from("dd_itens")
    .select("item_id, status, observacao, responsavel, arquivos, atualizado_em")
    .eq("processo_id", processoId);

  if (error) throw new Error(`Não foi possível carregar o checklist de due diligence: ${error.message}`);

  return new Map(
    (data ?? []).map((row) => [
      row.item_id,
      {
        itemId: row.item_id,
        status: row.status as StatusItemDd,
        observacao: row.observacao,
        responsavel: row.responsavel,
        arquivos: (row.arquivos ?? []) as ArquivoDd[],
        atualizadoEm: row.atualizado_em,
      },
    ]),
  );
}

export function estadoParaProgresso(estado: Map<string, EstadoItemDd>): EstadoDd {
  return Object.fromEntries([...estado.values()].map((e) => [e.itemId, e.status]));
}

interface RevisaoRow {
  id: string;
  colaborador_id: string;
  item_id: string;
  status: string;
  comentario: string;
  atualizado_em: string;
  colaboradores_processo: { email: string; papel: string } | { email: string; papel: string }[] | null;
}

export async function carregarRevisoesDd(supabase: SupabaseClient, processoId: string): Promise<RevisaoDd[]> {
  const { data, error } = await supabase
    .from("dd_revisoes")
    .select("id, colaborador_id, item_id, status, comentario, atualizado_em, colaboradores_processo(email, papel)")
    .eq("processo_id", processoId);

  if (error) throw new Error(`Não foi possível carregar as revisões da due diligence: ${error.message}`);

  return (data ?? []).map((raw) => {
    const row = raw as RevisaoRow;
    const colaborador = Array.isArray(row.colaboradores_processo)
      ? row.colaboradores_processo[0] ?? null
      : row.colaboradores_processo;
    return {
      id: row.id,
      colaboradorId: row.colaborador_id,
      itemId: row.item_id,
      status: row.status as StatusRevisaoDd,
      comentario: row.comentario,
      atualizadoEm: row.atualizado_em,
      email: colaborador?.email ?? null,
      papel: (colaborador?.papel as PapelProfissional | undefined) ?? null,
    };
  });
}

export interface PerguntaDd {
  id: string;
  itemId: string | null;
  pergunta: string;
  autorEmail: string;
  autorPapel: AutorPapelDd;
  resposta: string | null;
  respondidaPorEmail: string | null;
  respondidaEm: string | null;
  criadoEm: string;
}

/** Perguntas e respostas da DD (RG-108). A RLS decide quem lê. */
export async function carregarPerguntasDd(supabase: SupabaseClient, processoId: string): Promise<PerguntaDd[]> {
  const { data, error } = await supabase
    .from("dd_perguntas")
    .select("id, item_id, pergunta, autor_email, autor_papel, resposta, respondida_por_email, respondida_em, criado_em")
    .eq("processo_id", processoId)
    .order("criado_em", { ascending: false });

  if (error) throw new Error(`Não foi possível carregar as perguntas da due diligence: ${error.message}`);

  return (data ?? []).map((row) => ({
    id: row.id,
    itemId: row.item_id,
    pergunta: row.pergunta,
    autorEmail: row.autor_email,
    autorPapel: row.autor_papel as AutorPapelDd,
    resposta: row.resposta,
    respondidaPorEmail: row.respondida_por_email,
    respondidaEm: row.respondida_em,
    criadoEm: row.criado_em,
  }));
}

export interface LeituraDd {
  path: string;
  nome: string;
  resultado: ResultadoLeitura;
  modelo: string;
  criadoEm: string;
}

/** Leituras de documentos pela IA (RG-109), indexadas pelo path do arquivo. */
export async function carregarLeiturasDd(supabase: SupabaseClient, processoId: string): Promise<Map<string, LeituraDd>> {
  const { data, error } = await supabase
    .from("dd_leituras")
    .select("path, nome, resultado, modelo, criado_em")
    .eq("processo_id", processoId);

  if (error) throw new Error(`Não foi possível carregar as leituras de documentos: ${error.message}`);

  const mapa = new Map<string, LeituraDd>();
  for (const row of data ?? []) {
    const resultado = parseResultadoLeitura(row.resultado);
    if (!resultado) continue;
    mapa.set(row.path, { path: row.path, nome: row.nome, resultado, modelo: row.modelo, criadoEm: row.criado_em });
  }
  return mapa;
}
