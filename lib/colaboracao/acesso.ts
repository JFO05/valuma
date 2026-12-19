import type { SupabaseClient, User } from "@supabase/supabase-js";
import {
  normalizarEmail,
  type PapelProfissional,
  type StatusValidacao,
} from "@/lib/colaboracao/schema";

export interface MeuConvite {
  id: string;
  papel: PapelProfissional;
  validacao: {
    status: StatusValidacao;
    comentario: string;
    registroProfissional: string;
    atualizadoEm: string;
  } | null;
}

export interface AcessoProcesso {
  processo: { id: string; nome_empresa: string };
  souDono: boolean;
  /** Convites ativos do usuário logado neste processo (vazio para o dono). */
  meusConvites: MeuConvite[];
}

interface ValidacaoRow {
  status: string;
  comentario: string;
  registro_profissional: string;
  atualizado_em: string;
}

function primeiro<T>(valor: T | T[] | null | undefined): T | null {
  if (Array.isArray(valor)) return valor[0] ?? null;
  return valor ?? null;
}

function mapValidacao(row: ValidacaoRow | null): MeuConvite["validacao"] {
  if (!row) return null;
  return {
    status: row.status as StatusValidacao,
    comentario: row.comentario,
    registroProfissional: row.registro_profissional,
    atualizadoEm: row.atualizado_em,
  };
}

/**
 * Quem é o usuário logado em relação a um processo (RG-79). `null` quando a
 * RLS não deixa enxergar o processo (não existe, não é dono nem colaborador
 * ativo com e-mail confirmado).
 */
export async function carregarAcessoProcesso(
  supabase: SupabaseClient,
  processoId: string,
  user: User,
): Promise<AcessoProcesso | null> {
  const { data: processo, error } = await supabase
    .from("processos")
    .select("id, nome_empresa, user_id")
    .eq("id", processoId)
    .maybeSingle();

  if (error || !processo) return null;

  const souDono = processo.user_id === user.id;
  if (souDono || !user.email) {
    return { processo: { id: processo.id, nome_empresa: processo.nome_empresa }, souDono, meusConvites: [] };
  }

  const { data: convites, error: convitesError } = await supabase
    .from("colaboradores_processo")
    .select("id, papel, validacoes_profissionais(status, comentario, registro_profissional, atualizado_em)")
    .eq("processo_id", processoId)
    .eq("email", normalizarEmail(user.email))
    .eq("status", "ativo");

  if (convitesError) {
    throw new Error(`Não foi possível carregar seu convite: ${convitesError.message}`);
  }

  return {
    processo: { id: processo.id, nome_empresa: processo.nome_empresa },
    souDono: false,
    meusConvites: (convites ?? []).map((c) => ({
      id: c.id,
      papel: c.papel as PapelProfissional,
      validacao: mapValidacao(primeiro(c.validacoes_profissionais as ValidacaoRow | ValidacaoRow[] | null)),
    })),
  };
}

export interface ProfissionalConvidado {
  id: string;
  email: string;
  papel: PapelProfissional;
  status: "ativo" | "revogado";
  convidadoEm: string;
  revogadoEm: string | null;
  validacao: MeuConvite["validacao"];
}

/** Visão do dono: todos os convites do processo, ativos e revogados (RG-83), com a validação de cada um. */
export async function carregarProfissionaisDoProcesso(
  supabase: SupabaseClient,
  processoId: string,
): Promise<ProfissionalConvidado[]> {
  const { data, error } = await supabase
    .from("colaboradores_processo")
    .select(
      "id, email, papel, status, convidado_em, revogado_em, validacoes_profissionais(status, comentario, registro_profissional, atualizado_em)",
    )
    .eq("processo_id", processoId)
    .order("convidado_em", { ascending: false });

  if (error) {
    throw new Error(`Não foi possível carregar os profissionais convidados: ${error.message}`);
  }

  return (data ?? []).map((c) => ({
    id: c.id,
    email: c.email,
    papel: c.papel as PapelProfissional,
    status: c.status as "ativo" | "revogado",
    convidadoEm: c.convidado_em,
    revogadoEm: c.revogado_em,
    validacao: mapValidacao(primeiro(c.validacoes_profissionais as ValidacaoRow | ValidacaoRow[] | null)),
  }));
}
