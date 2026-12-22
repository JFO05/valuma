"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { MENSAGEM_SEM_CONTRATO, podeEditarProcesso } from "@/lib/contratos/servidor";
import { oportunidadeSchema, preferenciaVendaSchema } from "@/lib/matchmaking/schema";
import { calcularCompatibilidade, empresaParaMatch } from "@/lib/matchmaking/score";
import { carregarOperacoesAceitas } from "@/lib/matchmaking/carregar";
import { consolidarDadosProcesso } from "@/lib/valuation/consolidar";

type ActionResult = { success: true } | { success: false; error: string };

/**
 * Matchmaking do processo (RG-119 a RG-122): preferência de venda e funil de
 * contato. Só a equipe com contrato vigente edita; a RLS é a garantia final.
 */

const idSchema = z.string().uuid();

function revalidarCompradores(processoId: string) {
  revalidatePath(`/processos/${processoId}/compradores`);
}

async function clienteEditor(processoId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, erro: "Sessão expirada. Faça login novamente." };
  if (!idSchema.safeParse(processoId).success) return { supabase, erro: "Processo inválido." };
  if (!(await podeEditarProcesso(supabase, processoId))) return { supabase, erro: MENSAGEM_SEM_CONTRATO };
  return { supabase, erro: null };
}

export async function salvarPreferenciaVenda(processoId: string, dados: unknown): Promise<ActionResult> {
  const valores = preferenciaVendaSchema.safeParse(dados);
  if (!valores.success) return { success: false, error: valores.error.issues[0]?.message ?? "Dados inválidos." };

  const { supabase, erro } = await clienteEditor(processoId);
  if (erro) return { success: false, error: erro };

  const { error } = await supabase
    .from("processo_venda")
    .upsert({ processo_id: processoId, operacoes_aceitas: valores.data.operacoesAceitas }, { onConflict: "processo_id" });
  if (error) return { success: false, error: error.message };

  revalidarCompradores(processoId);
  return { success: true };
}

/** Adiciona um comprador da carteira ao funil, guardando a nota do momento (RG-120). */
export async function adicionarAoFunil(processoId: string, compradorId: string): Promise<ActionResult> {
  if (!idSchema.safeParse(compradorId).success) return { success: false, error: "Comprador inválido." };

  const { supabase, erro } = await clienteEditor(processoId);
  if (erro) return { success: false, error: erro };

  const [{ data: comprador }, { data: resultado }, operacoes, dados] = await Promise.all([
    supabase
      .from("compradores")
      .select("setores, ufs, portes, operacoes, receita_min, receita_max, valor_min, valor_max, ativo")
      .eq("id", compradorId)
      .maybeSingle(),
    supabase.from("resultados").select("valuation_final").eq("processo_id", processoId).maybeSingle(),
    carregarOperacoesAceitas(supabase, processoId),
    consolidarDadosProcesso(processoId),
  ]);
  if (!comprador || !comprador.ativo) return { success: false, error: "Comprador não encontrado ou inativo." };

  const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  const compat = calcularCompatibilidade(empresaParaMatch(dados, num(resultado?.valuation_final), operacoes), {
    setores: comprador.setores ?? [],
    ufs: comprador.ufs ?? [],
    portes: comprador.portes ?? [],
    operacoes: comprador.operacoes ?? [],
    receitaMin: num(comprador.receita_min),
    receitaMax: num(comprador.receita_max),
    valorMin: num(comprador.valor_min),
    valorMax: num(comprador.valor_max),
  });

  const { error } = await supabase
    .from("oportunidades")
    .insert({ processo_id: processoId, comprador_id: compradorId, nota_ao_incluir: compat.nota });
  if (error) {
    if (error.code === "23505") return { success: false, error: "Este comprador já está no funil." };
    if (error.code === "42501") return { success: false, error: "Este comprador não é da carteira do contrato do processo." };
    return { success: false, error: error.message };
  }

  revalidarCompradores(processoId);
  return { success: true };
}

export async function atualizarOportunidade(
  processoId: string,
  oportunidadeId: string,
  dados: unknown,
): Promise<ActionResult> {
  if (!idSchema.safeParse(oportunidadeId).success) return { success: false, error: "Oportunidade inválida." };

  const valores = oportunidadeSchema.safeParse(dados);
  if (!valores.success) return { success: false, error: valores.error.issues[0]?.message ?? "Dados inválidos." };

  const { supabase, erro } = await clienteEditor(processoId);
  if (erro) return { success: false, error: erro };

  const { data, error } = await supabase
    .from("oportunidades")
    .update({
      etapa: valores.data.etapa,
      motivo_descarte: valores.data.etapa === "descartado" ? valores.data.motivoDescarte : "",
      anotacoes: valores.data.anotacoes,
    })
    .eq("id", oportunidadeId)
    .eq("processo_id", processoId)
    .select("id");
  if (error) return { success: false, error: error.message };
  if (!data || data.length === 0) return { success: false, error: MENSAGEM_SEM_CONTRATO };

  revalidarCompradores(processoId);
  return { success: true };
}
