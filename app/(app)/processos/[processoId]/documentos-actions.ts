"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { validacaoSchema } from "@/lib/colaboracao/schema";
import { isTipoDocumento, secoesDeTexto, type SecaoTexto } from "@/lib/documentos/tipos";

type ActionResult = { success: true } | { success: false; error: string };

const TAMANHO_MAXIMO_SECAO = 20_000;

function revalidarDocumentos(processoId: string) {
  revalidatePath(`/processos/${processoId}/documentos`, "layout");
}

/**
 * Salva as edições do dono (RG-88). Só aceita as seções de texto definidas
 * para o tipo, com os títulos oficiais — seções de dados não são editáveis
 * e títulos vindos do cliente são ignorados.
 */
export async function salvarDocumento(
  processoId: string,
  tipo: string,
  conteudos: Record<string, string>,
): Promise<ActionResult> {
  if (!isTipoDocumento(tipo)) return { success: false, error: "Tipo de documento inválido." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Sessão expirada. Faça login novamente." };

  const { data: processo } = await supabase
    .from("processos")
    .select("id")
    .eq("id", processoId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!processo) return { success: false, error: "Só o responsável pelo processo pode editar documentos." };

  const secoes: SecaoTexto[] = secoesDeTexto(tipo).map((definicao) => ({
    chave: definicao.chave,
    titulo: definicao.titulo,
    conteudo: (conteudos[definicao.chave] ?? "").slice(0, TAMANHO_MAXIMO_SECAO),
  }));

  const { data, error } = await supabase
    .from("documentos_gerados")
    .update({ secoes, editado_em: new Date().toISOString() })
    .eq("processo_id", processoId)
    .eq("tipo", tipo)
    .select("id");

  if (error) return { success: false, error: error.message };
  if (!data || data.length === 0) return { success: false, error: "Documento ainda não foi gerado." };

  revalidarDocumentos(processoId);
  return { success: true };
}

/** Validação de um documento pelo profissional convidado (RG-90). */
export async function registrarValidacaoDocumento(
  processoId: string,
  documentoId: string,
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

  const { error } = await supabase.from("validacoes_documentos").upsert(
    {
      colaborador_id: colaboradorId,
      documento_id: documentoId,
      processo_id: processoId,
      status: validacao.data.status,
      comentario: validacao.data.comentario,
      registro_profissional: validacao.data.registroProfissional,
    },
    { onConflict: "colaborador_id,documento_id" },
  );

  if (error) {
    if (error.code === "42501") return { success: false, error: "Seu acesso a este processo não está ativo." };
    return { success: false, error: error.message };
  }

  revalidarDocumentos(processoId);
  return { success: true };
}
