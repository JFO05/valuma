import type { SupabaseClient } from "@supabase/supabase-js";
import type { PerfilProposta, StatusProposta } from "@/lib/comercial/proposta";

export interface SolicitacaoProposta {
  id: string;
  nome: string;
  empresa: string;
  email: string;
  telefone: string;
  perfil: PerfilProposta;
  mensagem: string;
  status: StatusProposta;
  criadoEm: string;
}

/** Solicitações de proposta mais recentes (RG-102) — a RLS só devolve linhas para o admin. */
export async function listarSolicitacoes(supabase: SupabaseClient, limite = 50): Promise<SolicitacaoProposta[]> {
  const { data, error } = await supabase
    .from("solicitacoes_proposta")
    .select("id, nome, empresa, email, telefone, perfil, mensagem, status, criado_em")
    .order("criado_em", { ascending: false })
    .limit(limite);

  if (error) throw new Error(`Não foi possível carregar as solicitações de proposta: ${error.message}`);

  return (data ?? []).map((row) => ({
    id: row.id,
    nome: row.nome,
    empresa: row.empresa,
    email: row.email,
    telefone: row.telefone,
    perfil: row.perfil as PerfilProposta,
    mensagem: row.mensagem,
    status: row.status as StatusProposta,
    criadoEm: row.criado_em,
  }));
}
