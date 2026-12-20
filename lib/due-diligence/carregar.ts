import type { SupabaseClient } from "@supabase/supabase-js";
import type { StatusItemDd, EstadoDd } from "@/lib/due-diligence/progresso";
import type { StatusRevisaoDd } from "@/lib/due-diligence/schema";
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
