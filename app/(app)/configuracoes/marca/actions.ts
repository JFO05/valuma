"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { BUCKET_MARCAS, logoPathValido, marcaSchema } from "@/lib/marca/marca";
import { carregarMarcaDoContrato, podeEditarMarca } from "@/lib/marca/servidor";

type ActionResult = { success: true } | { success: false; error: string };

const SEM_PERMISSAO =
  "Você não pode alterar a marca deste contrato. A marca própria é só para contratos de escritório vigentes.";

/**
 * Marca do escritório (RG-112 a RG-116). A RLS de contrato_marcas e do bucket
 * "marcas" é a garantia final; as checagens aqui dão mensagens claras.
 */

async function clienteComPermissao(contratoId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, erro: "Sessão expirada. Faça login novamente." };
  if (!(await podeEditarMarca(supabase, contratoId))) return { supabase, erro: SEM_PERMISSAO };
  return { supabase, erro: null };
}

function revalidarMarca() {
  // A marca aparece no header de todas as páginas do app.
  revalidatePath("/", "layout");
}

export async function salvarMarca(contratoId: string, dados: unknown): Promise<ActionResult> {
  const valores = marcaSchema.safeParse(dados);
  if (!valores.success) return { success: false, error: valores.error.issues[0]?.message ?? "Dados inválidos." };

  const { supabase, erro } = await clienteComPermissao(contratoId);
  if (erro) return { success: false, error: erro };

  const { error } = await supabase
    .from("contrato_marcas")
    .upsert({ contrato_id: contratoId, nome: valores.data.nome, cor: valores.data.cor }, { onConflict: "contrato_id" });
  if (error) return { success: false, error: error.message };

  revalidarMarca();
  return { success: true };
}

/** Registra um logo já enviado ao bucket pelo navegador e remove o anterior. */
export async function registrarLogoMarca(contratoId: string, path: string): Promise<ActionResult> {
  if (!logoPathValido(contratoId, path)) return { success: false, error: "Caminho de logo inválido." };

  const { supabase, erro } = await clienteComPermissao(contratoId);
  if (erro) return { success: false, error: erro };

  const atual = await carregarMarcaDoContrato(supabase, contratoId);
  if (!atual) return { success: false, error: "Salve o nome e a cor da marca antes de enviar o logo." };

  const { error } = await supabase.from("contrato_marcas").update({ logo_path: path }).eq("contrato_id", contratoId);
  if (error) return { success: false, error: error.message };

  if (atual.logoPath && atual.logoPath !== path) {
    // Falha ao apagar o arquivo antigo não desfaz a troca: só deixa um arquivo órfão.
    await supabase.storage.from(BUCKET_MARCAS).remove([atual.logoPath]);
  }

  revalidarMarca();
  return { success: true };
}

export async function removerLogoMarca(contratoId: string): Promise<ActionResult> {
  const { supabase, erro } = await clienteComPermissao(contratoId);
  if (erro) return { success: false, error: erro };

  const atual = await carregarMarcaDoContrato(supabase, contratoId);
  if (!atual?.logoPath) return { success: true };

  const { error } = await supabase.from("contrato_marcas").update({ logo_path: null }).eq("contrato_id", contratoId);
  if (error) return { success: false, error: error.message };
  await supabase.storage.from(BUCKET_MARCAS).remove([atual.logoPath]);

  revalidarMarca();
  return { success: true };
}

/** Volta à marca ValuM&A: apaga a marca e o logo. */
export async function removerMarca(contratoId: string): Promise<ActionResult> {
  const { supabase, erro } = await clienteComPermissao(contratoId);
  if (erro) return { success: false, error: erro };

  const atual = await carregarMarcaDoContrato(supabase, contratoId);
  if (!atual) return { success: true };

  const { error } = await supabase.from("contrato_marcas").delete().eq("contrato_id", contratoId);
  if (error) return { success: false, error: error.message };
  if (atual.logoPath) await supabase.storage.from(BUCKET_MARCAS).remove([atual.logoPath]);

  revalidarMarca();
  return { success: true };
}
