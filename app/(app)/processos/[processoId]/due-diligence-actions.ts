"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { MENSAGEM_SEM_CONTRATO, podeEditarProcesso } from "@/lib/contratos/servidor";
import { itemDdPorId } from "@/lib/due-diligence/itens";
import { itemDdSchema, revisaoDdSchema } from "@/lib/due-diligence/schema";
import type { ArquivoDd } from "@/lib/due-diligence/carregar";

type ActionResult = { success: true } | { success: false; error: string };

/**
 * Due diligence (RG-104 a RG-107). A RLS de dd_itens/dd_revisoes é a
 * garantia final; as checagens aqui dão mensagens claras.
 */

function revalidarDd(processoId: string) {
  revalidatePath(`/processos/${processoId}/due-diligence`);
}

async function clienteEditor(processoId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, erro: "Sessão expirada. Faça login novamente." };
  if (!(await podeEditarProcesso(supabase, processoId))) return { supabase, erro: MENSAGEM_SEM_CONTRATO };
  return { supabase, erro: null };
}

export async function salvarItemDd(processoId: string, itemId: string, dados: unknown): Promise<ActionResult> {
  if (!itemDdPorId(itemId)) return { success: false, error: "Item de due diligence desconhecido." };

  const valores = itemDdSchema.safeParse(dados);
  if (!valores.success) return { success: false, error: valores.error.issues[0]?.message ?? "Dados inválidos." };

  const { supabase, erro } = await clienteEditor(processoId);
  if (erro) return { success: false, error: erro };

  const { error } = await supabase.from("dd_itens").upsert(
    { processo_id: processoId, item_id: itemId, ...valores.data },
    { onConflict: "processo_id,item_id" },
  );
  if (error) return { success: false, error: error.message };

  revalidarDd(processoId);
  return { success: true };
}

const arquivoSchema = z.object({
  nome: z.string().min(1).max(300),
  path: z.string().min(1).max(600),
  tamanho: z.number().nonnegative(),
  tipo: z.string().max(200),
  enviadoEm: z.string().max(40),
});

async function arquivosAtuais(
  supabase: Awaited<ReturnType<typeof createClient>>,
  processoId: string,
  itemId: string,
): Promise<ArquivoDd[]> {
  const { data } = await supabase
    .from("dd_itens")
    .select("arquivos")
    .eq("processo_id", processoId)
    .eq("item_id", itemId)
    .maybeSingle();
  return ((data?.arquivos ?? []) as ArquivoDd[]);
}

/** Registra um arquivo já enviado ao Storage pelo navegador na pasta da DD do processo. */
export async function adicionarArquivoDd(processoId: string, itemId: string, arquivo: unknown): Promise<ActionResult> {
  if (!itemDdPorId(itemId)) return { success: false, error: "Item de due diligence desconhecido." };

  const valido = arquivoSchema.safeParse(arquivo);
  if (!valido.success) return { success: false, error: "Arquivo inválido." };
  // Só arquivos da pasta de DD deste processo podem ser referenciados.
  if (!valido.data.path.startsWith(`${processoId}/dd/`)) return { success: false, error: "Caminho de arquivo inválido." };

  const { supabase, erro } = await clienteEditor(processoId);
  if (erro) return { success: false, error: erro };

  const atuais = await arquivosAtuais(supabase, processoId, itemId);
  const { error } = await supabase.from("dd_itens").upsert(
    { processo_id: processoId, item_id: itemId, arquivos: [...atuais, valido.data] },
    { onConflict: "processo_id,item_id" },
  );
  if (error) return { success: false, error: error.message };

  revalidarDd(processoId);
  return { success: true };
}

export async function removerArquivoDd(processoId: string, itemId: string, path: string): Promise<ActionResult> {
  if (!path.startsWith(`${processoId}/dd/`)) return { success: false, error: "Caminho de arquivo inválido." };

  const { supabase, erro } = await clienteEditor(processoId);
  if (erro) return { success: false, error: erro };

  const { error: storageError } = await supabase.storage.from("documentos-intake").remove([path]);
  if (storageError) return { success: false, error: `Não foi possível remover o arquivo: ${storageError.message}` };

  const atuais = await arquivosAtuais(supabase, processoId, itemId);
  const { error } = await supabase
    .from("dd_itens")
    .update({ arquivos: atuais.filter((a) => a.path !== path) })
    .eq("processo_id", processoId)
    .eq("item_id", itemId);
  if (error) return { success: false, error: error.message };

  revalidarDd(processoId);
  return { success: true };
}

/** Revisão de um item pelo profissional convidado (RG-107). */
export async function registrarRevisaoDd(
  processoId: string,
  colaboradorId: string,
  itemId: string,
  dados: unknown,
): Promise<ActionResult> {
  if (!itemDdPorId(itemId)) return { success: false, error: "Item de due diligence desconhecido." };

  const revisao = revisaoDdSchema.safeParse(dados);
  if (!revisao.success) return { success: false, error: revisao.error.issues[0]?.message ?? "Dados inválidos." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Sessão expirada. Faça login novamente." };

  const { error } = await supabase.from("dd_revisoes").upsert(
    {
      colaborador_id: colaboradorId,
      processo_id: processoId,
      item_id: itemId,
      status: revisao.data.status,
      comentario: revisao.data.comentario,
    },
    { onConflict: "colaborador_id,item_id" },
  );

  if (error) {
    if (error.code === "42501") return { success: false, error: "Seu acesso a este processo não está ativo." };
    return { success: false, error: error.message };
  }

  revalidarDd(processoId);
  return { success: true };
}
