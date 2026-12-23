"use server";

import { createClient } from "@/lib/supabase/server";
import { propostaSchema } from "@/lib/comercial/proposta";
import { emailNovaProposta } from "@/lib/email/modelos";
import { baseUrlDoApp, emailAvisosAdmin, enviarDepois } from "@/lib/email/enviar";

type ActionResult = { success: true } | { success: false; error: string };

/** Formulário público (RG-102): qualquer visitante envia; só o admin lê, em /admin. */
export async function enviarSolicitacaoProposta(dados: unknown): Promise<ActionResult> {
  const proposta = propostaSchema.safeParse(dados);
  if (!proposta.success) {
    const campoIsca = proposta.error.issues.some((issue) => issue.path[0] === "site");
    // Robô que preencheu o campo-isca: responde como sucesso, sem gravar nada.
    if (campoIsca) return { success: true };
    return { success: false, error: proposta.error.issues[0]?.message ?? "Confira os dados do formulário." };
  }

  const supabase = await createClient();
  const { nome, empresa, email, telefone, perfil, mensagem } = proposta.data;
  const { error } = await supabase
    .from("solicitacoes_proposta")
    .insert({ nome, empresa, email, telefone, perfil, mensagem });

  if (error) {
    return { success: false, error: "Não foi possível enviar agora. Tente novamente em alguns instantes." };
  }

  // RG-125: avisa o administrador (EMAIL_AVISOS_ADMIN), se configurado.
  const admin = emailAvisosAdmin();
  if (admin) enviarDepois(emailNovaProposta({ para: admin, nome, empresa, perfil, baseUrl: baseUrlDoApp() }));

  return { success: true };
}
