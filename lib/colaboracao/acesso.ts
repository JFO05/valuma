import type { SupabaseClient, User } from "@supabase/supabase-js";
import {
  normalizarEmail,
  type PapelProfissional,
  type StatusValidacao,
} from "@/lib/colaboracao/schema";
import { podeEditarProcesso, podeLerComoEquipe } from "@/lib/contratos/servidor";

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
  /** Membro de contrato vigente do processo (RG-93): edita, gera e usa a IA. */
  podeEditar: boolean;
  /** Quem criou o processo ou membro do contrato dele, vigente ou não (RG-92/RG-94/RG-95). */
  daEquipe: boolean;
  /** Convites ativos do usuário logado neste processo (vazio para a equipe). */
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
 * Quem é o usuário logado em relação a um processo (RG-79, RG-92 a RG-95).
 * `null` quando a RLS não deixa enxergar o processo. As permissões vêm das
 * funções SQL pode_editar_processo/pode_ler_processo, a mesma regra da RLS.
 */
export async function carregarAcessoProcesso(
  supabase: SupabaseClient,
  processoId: string,
  user: User,
): Promise<AcessoProcesso | null> {
  const { data: processo, error } = await supabase
    .from("processos")
    .select("id, nome_empresa")
    .eq("id", processoId)
    .maybeSingle();

  if (error || !processo) return null;

  const [podeEditar, daEquipe] = await Promise.all([
    podeEditarProcesso(supabase, processoId),
    podeLerComoEquipe(supabase, processoId),
  ]);
  const base = { processo: { id: processo.id, nome_empresa: processo.nome_empresa }, podeEditar, daEquipe };

  if (daEquipe || !user.email) {
    return { ...base, meusConvites: [] };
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
    ...base,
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
