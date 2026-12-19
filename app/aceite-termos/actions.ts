"use server";

import { createClient } from "@/lib/supabase/server";
import { VERSAO_TERMOS } from "@/lib/content/legal";

type ActionResult = { success: true } | { success: false; error: string };

/** RG-101: registra a versão aceita e a data — sempre a versão atual, nunca uma vinda do cliente. */
export async function aceitarTermos(): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Sessão expirada. Faça login novamente." };

  const { error } = await supabase
    .from("users")
    .update({ termos_versao_aceita: VERSAO_TERMOS, termos_aceitos_em: new Date().toISOString() })
    .eq("id", user.id);

  if (error) return { success: false, error: error.message };
  return { success: true };
}
