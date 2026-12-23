"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { souAdmin } from "@/lib/contratos/servidor";
import { contratoSchema, type ContratoValues } from "@/lib/contratos/schema";
import { normalizarEmail } from "@/lib/colaboracao/schema";
import { STATUS_PROPOSTA } from "@/lib/comercial/proposta";
import { emailMembroContrato } from "@/lib/email/modelos";
import { baseUrlDoApp, enviarDepois } from "@/lib/email/enviar";

type ActionResult<T = undefined> = { success: true; data?: T } | { success: false; error: string };

const NAO_AUTORIZADO = "Apenas administradores podem fazer isso.";

/**
 * Área de administração (RG-97). A RLS das tabelas de contrato já exige
 * sou_admin(); a checagem aqui devolve uma mensagem clara em vez de uma
 * falha silenciosa da policy.
 */
async function clienteAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !(await souAdmin(supabase))) return null;
  return supabase;
}

function colunasContrato(dados: ContratoValues) {
  return {
    cliente_nome: dados.clienteNome,
    tipo: dados.tipo,
    inicio: dados.inicio,
    fim: dados.fim,
    status: dados.status,
    limite_ia_mensal: dados.limiteIaMensal,
    observacoes: dados.observacoes,
  };
}

export async function criarContrato(dados: unknown): Promise<ActionResult<{ id: string }>> {
  const supabase = await clienteAdmin();
  if (!supabase) return { success: false, error: NAO_AUTORIZADO };

  const contrato = contratoSchema.safeParse(dados);
  if (!contrato.success) {
    return { success: false, error: contrato.error.issues[0]?.message ?? "Dados do contrato inválidos." };
  }

  const { data, error } = await supabase
    .from("contratos")
    .insert(colunasContrato(contrato.data))
    .select("id")
    .single();

  if (error || !data) return { success: false, error: error?.message ?? "Não foi possível criar o contrato." };

  revalidatePath("/admin");
  return { success: true, data: { id: data.id } };
}

export async function atualizarContrato(contratoId: string, dados: unknown): Promise<ActionResult> {
  const supabase = await clienteAdmin();
  if (!supabase) return { success: false, error: NAO_AUTORIZADO };

  const contrato = contratoSchema.safeParse(dados);
  if (!contrato.success) {
    return { success: false, error: contrato.error.issues[0]?.message ?? "Dados do contrato inválidos." };
  }

  const { error } = await supabase.from("contratos").update(colunasContrato(contrato.data)).eq("id", contratoId);
  if (error) return { success: false, error: error.message };

  revalidatePath("/admin", "layout");
  return { success: true };
}

const emailSchema = z.string().transform(normalizarEmail).pipe(z.string().email("Informe um e-mail válido"));

export async function adicionarMembro(contratoId: string, email: string): Promise<ActionResult> {
  const supabase = await clienteAdmin();
  if (!supabase) return { success: false, error: NAO_AUTORIZADO };

  const emailValido = emailSchema.safeParse(email);
  if (!emailValido.success) return { success: false, error: emailValido.error.issues[0]?.message ?? "E-mail inválido." };

  const { error } = await supabase.from("contrato_membros").insert({ contrato_id: contratoId, email: emailValido.data });

  if (error) {
    // 23505 = unique_violation: o e-mail já é membro ativo de um contrato (RG-98).
    if (error.code === "23505") {
      return { success: false, error: "Este e-mail já pertence a um contrato ativo. Remova-o do outro contrato antes." };
    }
    return { success: false, error: error.message };
  }

  // RG-125: avisa o novo membro por e-mail (depois da resposta).
  const { data: contrato } = await supabase.from("contratos").select("cliente_nome").eq("id", contratoId).maybeSingle();
  if (contrato) {
    enviarDepois(
      emailMembroContrato({ para: emailValido.data, clienteNome: contrato.cliente_nome, baseUrl: baseUrlDoApp() }),
    );
  }

  revalidatePath(`/admin/contratos/${contratoId}`);
  return { success: true };
}

export async function removerMembro(contratoId: string, membroId: string): Promise<ActionResult> {
  const supabase = await clienteAdmin();
  if (!supabase) return { success: false, error: NAO_AUTORIZADO };

  const { error } = await supabase
    .from("contrato_membros")
    .update({ removido_em: new Date().toISOString() })
    .eq("id", membroId)
    .eq("contrato_id", contratoId)
    .is("removido_em", null);

  if (error) return { success: false, error: error.message };

  revalidatePath(`/admin/contratos/${contratoId}`);
  return { success: true };
}

const statusPropostaSchema = z.enum(STATUS_PROPOSTA);

/** RG-102: acompanhamento das solicitações de proposta. */
export async function atualizarStatusSolicitacao(solicitacaoId: string, status: string): Promise<ActionResult> {
  const supabase = await clienteAdmin();
  if (!supabase) return { success: false, error: NAO_AUTORIZADO };

  const statusValido = statusPropostaSchema.safeParse(status);
  if (!statusValido.success) return { success: false, error: "Status inválido." };

  const { error } = await supabase
    .from("solicitacoes_proposta")
    .update({ status: statusValido.data })
    .eq("id", solicitacaoId);

  if (error) return { success: false, error: error.message };

  revalidatePath("/admin");
  return { success: true };
}

/** RG-95: vincula ao contrato os processos legados (sem contrato) criados por este e-mail. */
export async function vincularProcessosLegados(
  contratoId: string,
  email: string,
): Promise<ActionResult<{ total: number }>> {
  const supabase = await clienteAdmin();
  if (!supabase) return { success: false, error: NAO_AUTORIZADO };

  const { data, error } = await supabase.rpc("admin_vincular_processos", {
    p_email: normalizarEmail(email),
    p_contrato_id: contratoId,
  });

  if (error) return { success: false, error: error.message };

  revalidatePath(`/admin/contratos/${contratoId}`);
  return { success: true, data: { total: typeof data === "number" ? data : 0 } };
}
