import type { SupabaseClient } from "@supabase/supabase-js";
import { carregarMeuContrato } from "@/lib/contratos/servidor";
import { BUCKET_MARCAS, marcaPermitida, type MarcaAtiva } from "@/lib/marca/marca";

/**
 * Marca do escritório (RG-112 a RG-116). A RLS de contrato_marcas decide quem
 * lê; estes helpers só montam a marca pronta para exibir.
 */

export interface MarcaContrato {
  contratoId: string;
  nome: string;
  cor: string;
  logoPath: string | null;
  atualizadoEm: string;
}

interface MarcaRow {
  contrato_id: string;
  nome: string;
  cor: string;
  logo_path: string | null;
  atualizado_em: string;
}

function deRow(row: MarcaRow): MarcaContrato {
  return {
    contratoId: row.contrato_id,
    nome: row.nome,
    cor: row.cor,
    logoPath: row.logo_path,
    atualizadoEm: row.atualizado_em,
  };
}

export function urlDoLogo(supabase: SupabaseClient, logoPath: string | null): string | null {
  if (!logoPath) return null;
  return supabase.storage.from(BUCKET_MARCAS).getPublicUrl(logoPath).data.publicUrl;
}

export function paraMarcaAtiva(supabase: SupabaseClient, marca: MarcaContrato | null): MarcaAtiva | null {
  if (!marca) return null;
  return { nome: marca.nome, cor: marca.cor, logoUrl: urlDoLogo(supabase, marca.logoPath) };
}

export async function carregarMarcaDoContrato(
  supabase: SupabaseClient,
  contratoId: string,
): Promise<MarcaContrato | null> {
  const { data, error } = await supabase
    .from("contrato_marcas")
    .select("contrato_id, nome, cor, logo_path, atualizado_em")
    .eq("contrato_id", contratoId)
    .maybeSingle();
  if (error) throw new Error(`Não foi possível carregar a marca do contrato: ${error.message}`);
  return data ? deRow(data as MarcaRow) : null;
}

/**
 * Marca do header (RG-113): a do contrato do usuário logado, se for de
 * escritório. Contrato encerrado mantém a marca (o app fica somente leitura,
 * mas continua sendo do escritório). `podeConfigurar` mostra o atalho no
 * menu de perfil.
 */
export async function carregarMinhaMarca(
  supabase: SupabaseClient,
  email: string | undefined,
): Promise<{ marca: MarcaAtiva | null; podeConfigurar: boolean }> {
  const contrato = await carregarMeuContrato(supabase, email);
  if (!contrato || !marcaPermitida(contrato.tipo)) return { marca: null, podeConfigurar: false };
  return {
    marca: paraMarcaAtiva(supabase, await carregarMarcaDoContrato(supabase, contrato.id)),
    podeConfigurar: true,
  };
}

/**
 * Marca dos PDFs (RG-114): a do contrato do processo, para a equipe e para o
 * profissional convidado. A policy de contrato_marcas libera a leitura para
 * quem lê algum processo do contrato.
 */
export async function carregarMarcaDoProcesso(supabase: SupabaseClient, processoId: string): Promise<MarcaAtiva | null> {
  const { data: processo } = await supabase.from("processos").select("contrato_id").eq("id", processoId).maybeSingle();
  if (!processo?.contrato_id) return null;
  // Sem acesso ou sem marca: segue a marca ValuM&A (não é erro).
  const { data } = await supabase
    .from("contrato_marcas")
    .select("contrato_id, nome, cor, logo_path, atualizado_em")
    .eq("contrato_id", processo.contrato_id)
    .maybeSingle();
  return paraMarcaAtiva(supabase, data ? deRow(data as MarcaRow) : null);
}

export async function podeEditarMarca(supabase: SupabaseClient, contratoId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("pode_editar_marca", { p_contrato_id: contratoId });
  if (error) throw new Error(`Não foi possível verificar a permissão da marca: ${error.message}`);
  return data === true;
}
