"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { compradorSchema } from "@/lib/matchmaking/schema";
import { podeEditarCarteira } from "@/lib/matchmaking/carregar";

type ActionResult = { success: true } | { success: false; error: string };

const MENSAGEM_SEM_PERMISSAO =
  "A carteira de compradores só pode ser alterada com o contrato vigente. Fale com o administrador.";

/**
 * Carteira de compradores do contrato (RG-117, RG-122). A RLS de compradores
 * é a garantia final; as checagens aqui dão mensagens claras.
 */

function revalidarCarteira() {
  revalidatePath("/compradores");
  // As páginas de compradores dos processos usam a carteira.
  revalidatePath("/processos/[processoId]/compradores", "page");
}

async function clienteDaCarteira(contratoId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, erro: "Sessão expirada. Faça login novamente." };
  if (!(await podeEditarCarteira(supabase, contratoId))) return { supabase, erro: MENSAGEM_SEM_PERMISSAO };
  return { supabase, erro: null };
}

const idSchema = z.string().uuid();

export async function salvarComprador(
  contratoId: string,
  compradorId: string | null,
  dados: unknown,
): Promise<ActionResult> {
  if (!idSchema.safeParse(contratoId).success) return { success: false, error: "Contrato inválido." };
  if (compradorId !== null && !idSchema.safeParse(compradorId).success) {
    return { success: false, error: "Comprador inválido." };
  }

  const valores = compradorSchema.safeParse(dados);
  if (!valores.success) return { success: false, error: valores.error.issues[0]?.message ?? "Dados inválidos." };

  const { supabase, erro } = await clienteDaCarteira(contratoId);
  if (erro) return { success: false, error: erro };

  const v = valores.data;
  const linha = {
    nome: v.nome,
    tipo: v.tipo,
    contato_nome: v.contatoNome,
    contato_email: v.contatoEmail,
    contato_telefone: v.contatoTelefone,
    setores: v.setores,
    ufs: v.ufs,
    portes: v.portes,
    operacoes: v.operacoes,
    receita_min: v.receitaMin,
    receita_max: v.receitaMax,
    valor_min: v.valorMin,
    valor_max: v.valorMax,
    observacoes: v.observacoes,
  };

  if (compradorId === null) {
    const { error } = await supabase.from("compradores").insert({ contrato_id: contratoId, ...linha });
    if (error) return { success: false, error: error.message };
  } else {
    const { data, error } = await supabase
      .from("compradores")
      .update(linha)
      .eq("id", compradorId)
      .eq("contrato_id", contratoId)
      .select("id");
    if (error) return { success: false, error: error.message };
    if (!data || data.length === 0) return { success: false, error: MENSAGEM_SEM_PERMISSAO };
  }

  revalidarCarteira();
  return { success: true };
}

/** RG-117: comprador não é excluído — é desativado (o funil dos processos guarda o histórico). */
export async function alterarAtivoComprador(
  contratoId: string,
  compradorId: string,
  ativo: boolean,
): Promise<ActionResult> {
  if (!idSchema.safeParse(contratoId).success || !idSchema.safeParse(compradorId).success) {
    return { success: false, error: "Comprador inválido." };
  }

  const { supabase, erro } = await clienteDaCarteira(contratoId);
  if (erro) return { success: false, error: erro };

  const { data, error } = await supabase
    .from("compradores")
    .update({ ativo })
    .eq("id", compradorId)
    .eq("contrato_id", contratoId)
    .select("id");
  if (error) return { success: false, error: error.message };
  if (!data || data.length === 0) return { success: false, error: MENSAGEM_SEM_PERMISSAO };

  revalidarCarteira();
  return { success: true };
}
