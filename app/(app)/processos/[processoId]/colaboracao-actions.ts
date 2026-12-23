"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { MENSAGEM_SEM_CONTRATO, podeEditarProcesso } from "@/lib/contratos/servidor";
import {
  conviteSchema,
  normalizarEmail,
  validacaoSchema,
  type PapelProfissional,
} from "@/lib/colaboracao/schema";
import { emailConviteProfissional } from "@/lib/email/modelos";
import { baseUrlDoApp, enviarDepois } from "@/lib/email/enviar";

type ActionResult = { success: true } | { success: false; error: string };

/**
 * Portal do contador/advogado (RG-78 a RG-83). A RLS é a garantia final de
 * quem pode o quê; as checagens explícitas aqui existem para devolver uma
 * mensagem clara em vez de uma falha silenciosa da policy.
 */

function revalidarProcesso(processoId: string) {
  revalidatePath(`/processos/${processoId}/resultado`);
  revalidatePath(`/processos/${processoId}/revisao`);
  revalidatePath("/dashboard");
}

export async function convidarProfissional(
  processoId: string,
  dados: { email: string; papel: PapelProfissional },
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { success: false, error: "Sessão expirada. Faça login novamente." };

  const convite = conviteSchema.safeParse(dados);
  if (!convite.success) {
    return { success: false, error: convite.error.issues[0]?.message ?? "Dados do convite inválidos." };
  }

  if (!(await podeEditarProcesso(supabase, processoId))) {
    return { success: false, error: MENSAGEM_SEM_CONTRATO };
  }

  if (user.email && normalizarEmail(user.email) === convite.data.email) {
    return { success: false, error: "Você não pode convidar o seu próprio e-mail." };
  }

  const { error } = await supabase.from("colaboradores_processo").insert({
    processo_id: processoId,
    email: convite.data.email,
    papel: convite.data.papel,
  });

  if (error) {
    // 23505 = unique_violation (convite ativo igual já existe).
    if (error.code === "23505") {
      return { success: false, error: "Este e-mail já tem um convite ativo com esse papel neste processo." };
    }
    return { success: false, error: error.message };
  }

  // RG-125: avisa o convidado por e-mail (depois da resposta; falha não desfaz o convite).
  const [{ data: processo }, { data: perfil }] = await Promise.all([
    supabase.from("processos").select("nome_empresa").eq("id", processoId).maybeSingle(),
    supabase.from("users").select("nome_completo").eq("id", user.id).maybeSingle(),
  ]);
  if (processo) {
    enviarDepois(
      emailConviteProfissional({
        para: convite.data.email,
        papel: convite.data.papel,
        nomeEmpresa: processo.nome_empresa,
        convidadoPor: perfil?.nome_completo?.trim() || user.email || "A equipe do processo",
        baseUrl: baseUrlDoApp(),
      }),
    );
  }

  revalidarProcesso(processoId);
  return { success: true };
}

export async function revogarProfissional(processoId: string, colaboradorId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { success: false, error: "Sessão expirada. Faça login novamente." };

  // RG-83: revogar nunca apaga — a validação registrada continua no histórico.
  const { data, error } = await supabase
    .from("colaboradores_processo")
    .update({ status: "revogado", revogado_em: new Date().toISOString() })
    .eq("id", colaboradorId)
    .eq("processo_id", processoId)
    .eq("status", "ativo")
    .select("id");

  if (error) return { success: false, error: error.message };
  if (!data || data.length === 0) {
    return { success: false, error: "Convite não encontrado ou já revogado." };
  }

  revalidarProcesso(processoId);
  return { success: true };
}

export async function registrarValidacao(
  processoId: string,
  colaboradorId: string,
  dados: { status: string; comentario: string; registroProfissional: string },
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { success: false, error: "Sessão expirada. Faça login novamente." };

  const validacao = validacaoSchema.safeParse(dados);
  if (!validacao.success) {
    return { success: false, error: validacao.error.issues[0]?.message ?? "Dados da validação inválidos." };
  }

  const { error } = await supabase.from("validacoes_profissionais").upsert(
    {
      colaborador_id: colaboradorId,
      processo_id: processoId,
      status: validacao.data.status,
      comentario: validacao.data.comentario,
      registro_profissional: validacao.data.registroProfissional,
    },
    { onConflict: "colaborador_id" },
  );

  if (error) {
    // 42501 = RLS negou: convite revogado, de outra pessoa, ou e-mail ainda não confirmado.
    if (error.code === "42501") {
      return { success: false, error: "Seu acesso a este processo não está ativo." };
    }
    return { success: false, error: error.message };
  }

  revalidarProcesso(processoId);
  return { success: true };
}
